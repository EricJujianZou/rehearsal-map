"use client";

// Import screen (/): the sample sheet arrives pasted and parsed. The coach fixes the marked cells
// and saves. Preview requests run 300ms after the last edit.

import { ArrowRight, CircleAlert } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { api, errorMessage } from "@/lib/client/api";
import { track } from "@/lib/client/analytics";
import { useChampions } from "@/lib/client/champions";
import { trackRequest } from "@/lib/client/loading";
import { ensureWorkspace } from "@/lib/client/workspace";
import { ROLE_LABEL } from "@/components/RoleIcon";
import { ROLES, type CellFix, type ImportPreview, type Role } from "@/lib/types";
import { ChampionPicker } from "./ChampionPicker";
import { FixList, FixListSkeleton, type FixItem } from "./FlagFix";
import { PasteBox } from "./PasteBox";
import { PreviewTable } from "./PreviewTable";

const PREVIEW_DEBOUNCE_MS = 300;
const PASTED_TITLE = "Pasted sheet";

/** A fix plus the text of its line when it was made. An edit to that line drops the fix. */
interface HeldFix extends CellFix {
  line: string;
}

function linesOf(text: string): string[] {
  return text.split(/\r?\n/);
}

function keepValid(fixes: HeldFix[], text: string): HeldFix[] {
  const lines = linesOf(text);
  return fixes.filter((f) => lines[f.row - 1] === f.line);
}

function plain(fixes: HeldFix[]): CellFix[] {
  return fixes.map(({ row, role, championId }) => ({ row, role, championId }));
}

function saveKey(text: string, fixes: CellFix[]): string {
  const sorted = [...fixes].sort((a, b) => a.row - b.row || a.role.localeCompare(b.role));
  return JSON.stringify([text, sorted.map((f) => [f.row, f.role, f.championId])]);
}

const gamesLabel = (n: number) => (n === 1 ? "1 game" : `${n} games`);

export function ImportScreen() {
  const champions = useChampions();
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [sample, setSample] = useState<{ name: string; text: string } | null>(null);
  const [text, setText] = useState("");
  const [fixes, setFixes] = useState<HeldFix[]>([]);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const [picking, setPicking] = useState<FixItem | null>(null);
  // Suggestions per (row, role, pasted text). A fixed cell comes back with no suggestions,
  // and its row keeps the ones it had.
  const suggestionCache = useRef(new Map<string, string[]>());
  const firstPreview = useRef(true);

  // 1. Workspace: the last saved sheet, else the sample sheet.
  useEffect(() => {
    let live = true;
    setLoadError(null);
    ensureWorkspace()
      .then((s) => {
        if (!live) return;
        setWorkspaceId(s.workspace.id);
        setSample(s.sampleSheet);
        if (s.lastImport) {
          const lines = linesOf(s.lastImport.text);
          setText(s.lastImport.text);
          setFixes(s.lastImport.fixes.map((f) => ({ ...f, line: lines[f.row - 1] ?? "" })));
          setSavedKey(saveKey(s.lastImport.text, s.lastImport.fixes));
        } else if (s.sampleSheet) {
          setText(s.sampleSheet.text);
        }
      })
      .catch((e) => {
        if (live) setLoadError(errorMessage(e));
      });
    return () => {
      live = false;
    };
  }, [attempt]);

  const fixesForApi = useMemo(() => plain(fixes), [fixes]);
  const fixesKey = JSON.stringify(fixesForApi);

  // 2. Preview, 300ms after the last change (the first one at once).
  useEffect(() => {
    if (!workspaceId) return;
    if (!text.trim()) {
      setPreview(null);
      return;
    }
    let live = true;
    const delay = firstPreview.current ? 0 : PREVIEW_DEBOUNCE_MS;
    firstPreview.current = false;
    const timer = setTimeout(() => {
      trackRequest("Reading sheet", api.previewImport(workspaceId, { text, fixes: JSON.parse(fixesKey) as CellFix[] }))
        .then((p) => {
          if (!live) return;
          for (const r of p.rows) {
            for (const c of r.cells) {
              if (c.state === "flagged") suggestionCache.current.set(`${r.row}:${c.role}:${c.raw}`, c.suggestions);
            }
          }
          setPreview(p);
          setPreviewError(null);
        })
        .catch((e) => {
          if (live) setPreviewError(errorMessage(e));
        });
    }, delay);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [workspaceId, text, fixesKey]);

  const items: FixItem[] = useMemo(() => {
    if (!preview) return [];
    const out: FixItem[] = [];
    for (const r of preview.rows) {
      for (const role of ROLES) {
        const c = r.cells.find((x) => x.role === role);
        if (!c) continue;
        const fix = fixes.find((f) => f.row === r.row && f.role === role);
        const cached = suggestionCache.current.get(`${r.row}:${role}:${c.raw}`);
        if (c.state === "flagged" || (c.state === "fixed" && (fix || cached))) {
          out.push({
            row: r.row,
            role,
            raw: c.raw,
            suggestions: c.state === "flagged" ? c.suggestions : (cached ?? []),
            chosen: fix?.championId ?? null,
          });
        }
      }
    }
    return out;
  }, [preview, fixes]);

  function onText(next: string) {
    setText(next);
    setFixes((prev) => keepValid(prev, next));
  }

  function choose(item: { row: number; role: Role }, championId: string | null) {
    setFixes((prev) => {
      const rest = prev.filter((f) => !(f.row === item.row && f.role === item.role));
      if (!championId) return rest;
      const line = linesOf(text)[item.row - 1] ?? "";
      return [...rest, { row: item.row, role: item.role, championId, line }];
    });
  }

  async function save() {
    if (!workspaceId || !preview) return;
    const body = { text, fixes: fixesForApi };
    setSaving(true);
    setSaveError(null);
    try {
      const r = await trackRequest(`Saving ${gamesLabel(preview.games)}`, api.saveScrims(workspaceId, body));
      setSavedKey(saveKey(body.text, body.fixes));
      track("scrims-saved", { games: r.saved, fixed: body.fixes.length });
    } catch (e) {
      setSaveError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  const currentKey = saveKey(text, fixesForApi);
  const saved = savedKey !== null;
  const dirty = savedKey !== currentKey;
  const title = sample && text === sample.text ? sample.name : PASTED_TITLE;
  const games = preview?.games ?? 0;
  // Until the first preview arrives the fix list keeps its place with skeleton rows. A load or
  // preview error, or an empty paste box, means no preview is on its way.
  const waitingForPreview =
    preview === null && !loadError && !previewError && (workspaceId === null || text.trim() !== "");
  const pickerLabel = picking
    ? `Champion for row ${picking.row}, ${ROLE_LABEL[picking.role].toLowerCase()}`
    : "Champion";

  return (
    <div className="container">
      <div className="import">
        <header className="import__head">
          <h1 className="display">Rehearsal Map</h1>
          <p className="import__line">
            Paste your scrim sheet as it is, and choose the champion for each cell it could not read.
          </p>
          {loadError ? (
            <p className="error-line" role="alert">
              <CircleAlert size={18} strokeWidth={1.5} aria-hidden="true" />
              {loadError}
              <button type="button" className="text-link" onClick={() => setAttempt((n) => n + 1)}>
                Try again
              </button>
            </p>
          ) : null}
        </header>

        <div className="import__fixes">
          {waitingForPreview ? (
            <FixListSkeleton />
          ) : (
            <FixList items={items} champions={champions} onChoose={choose} onSearch={setPicking} />
          )}
        </div>

        <div className="import__side">
          <div className="save-slot">
            {/* After a save, the accent Opponents link takes the Save button's place until the next edit. */}
            {saved && !dirty ? null : (
              <button
                type="button"
                className="btn btn--accent"
                disabled={!preview || games === 0 || saving}
                aria-busy={saving}
                onClick={save}
              >
                {preview ? `Save ${gamesLabel(games)}` : "Save"}
              </button>
            )}
            {saved ? (
              <Link
                href="/opponents"
                className={`btn${dirty ? "" : " btn--accent"}`}
                data-testid="opponents-link"
              >
                Opponents
                <ArrowRight size={18} strokeWidth={1.5} aria-hidden="true" />
              </Link>
            ) : null}
            {saveError ? (
              <p className="error-line" role="alert">
                <CircleAlert size={18} strokeWidth={1.5} aria-hidden="true" />
                {saveError}
              </p>
            ) : null}
          </div>
          <PasteBox title={title} value={text} onChange={onText} />
          {previewError ? (
            <p className="error-line" role="alert">
              <CircleAlert size={18} strokeWidth={1.5} aria-hidden="true" />
              {previewError}
            </p>
          ) : null}
        </div>

        <div className="import__table">
          <PreviewTable preview={preview} champions={champions} />
        </div>
      </div>

      <ChampionPicker
        raw={picking ? picking.raw : null}
        label={pickerLabel}
        champions={champions}
        onPick={(id) => {
          if (picking) choose(picking, id);
          setPicking(null);
        }}
        onClose={() => setPicking(null)}
      />
    </div>
  );
}
