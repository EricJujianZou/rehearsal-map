"use client";

// Map screen (/vs/[slug]): the focal unrehearsed count, the role by game coverage grid and the plan rail.

import { CircleAlert } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { GameTabs } from "@/components/GameTabs";
import { PlanRail } from "@/components/plan/PlanRail";
import { api, errorMessage } from "@/lib/client/api";
import { track } from "@/lib/client/analytics";
import { useChampions } from "@/lib/client/champions";
import { trackRequest } from "@/lib/client/loading";
import { rememberSnapshot, rememberTeams, setLastOpponent, useTeamName } from "@/lib/client/prefs";
import { ensureWorkspace } from "@/lib/client/workspace";
import type {
  ChampionCell,
  CoverageMap,
  GameNumber,
  MarkPlayedResponse,
  Plan,
  Role,
  SeriesFormat,
} from "@/lib/types";
import { ChampionDetail } from "./ChampionDetail";
import { CoverageGrid, cellKey, gamesFor, pickKey } from "./CoverageGrid";
import { FocalCount } from "./FocalCount";
import { FormatToggle } from "./FormatToggle";

const FOCAL_LABEL = "likely picks with no scrim game";
const GRID_ID = "coverage-grid";
const STAGGER_MS = 40;

type Selected = { role: Role; game: GameNumber; championId: string };

/** Scrim games per (role, champion) in a coverage map. */
function scrimCounts(coverage: CoverageMap): Map<string, number> {
  const m = new Map<string, number>();
  for (const cell of coverage.cells) {
    for (const c of cell.champions) m.set(pickKey(cell.role, c.championId), c.scrimGames);
  }
  return m;
}

/** Cells whose tally grew, 40ms apart in reading order (role rows, then game columns). */
function drawDelays(before: Map<string, number>, after: CoverageMap): Map<string, number> {
  const delays = new Map<string, number>();
  let k = 0;
  for (const cell of after.cells) {
    const grew = cell.champions.some((c) => c.scrimGames > (before.get(pickKey(cell.role, c.championId)) ?? 0));
    if (grew) {
      delays.set(cellKey(cell.role, cell.game), k * STAGGER_MS);
      k += 1;
    }
  }
  return delays;
}

export function MapScreen({ slug }: { slug: string }) {
  const champions = useChampions();
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [teamSlug, setTeamSlug] = useState("cloud9");
  const [format, setFormat] = useState<SeriesFormat | null>(null);
  const [coverage, setCoverage] = useState<CoverageMap | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [phoneGame, setPhoneGame] = useState<GameNumber>(1);
  const [selected, setSelected] = useState<Selected | null>(null);
  const [drawFrom, setDrawFrom] = useState<Map<string, number> | null>(null);
  const [delays, setDelays] = useState<Map<string, number> | null>(null);
  const [focal, setFocal] = useState<number | null>(null);
  const viewed = useRef(false);
  const skipFetch = useRef<SeriesFormat | null>(null);

  const teamName = useTeamName(teamSlug);
  const opponentName = useTeamName(slug);

  // 1. Workspace: id, the plan to restore, and the format it was made for.
  useEffect(() => {
    let live = true;
    setError(null);
    ensureWorkspace()
      .then((s) => {
        if (!live) return;
        setWorkspaceId(s.workspace.id);
        setTeamSlug(s.workspace.team.slug);
        const restore = s.latestPlan && s.latestPlan.opponent.slug === slug ? s.latestPlan : null;
        setPlan(restore);
        setFormat(restore ? restore.format : "bo5");
      })
      .catch((e) => {
        if (live) setError(errorMessage(e));
      });
    return () => {
      live = false;
    };
  }, [slug, attempt]);

  // 2. Coverage for the chosen format.
  useEffect(() => {
    if (!workspaceId || !format) return;
    if (skipFetch.current === format) {
      skipFetch.current = null;
      return;
    }
    let live = true;
    setCoverage(null);
    setDrawFrom(null);
    setDelays(null);
    setError(null);
    trackRequest("Loading the map", api.coverage(workspaceId, slug, format))
      .then((c) => {
        if (!live) return;
        setCoverage(c);
        setFocal(c.unrehearsed);
        rememberTeams([c.team, c.opponent]);
        rememberSnapshot(c.snapshot);
        setLastOpponent(slug);
        if (!viewed.current) {
          viewed.current = true;
          track("map-viewed", { opponent: slug, format: c.format, unrehearsed: c.unrehearsed });
        }
      })
      .catch((e) => {
        if (live) setError(errorMessage(e));
      });
    return () => {
      live = false;
    };
  }, [workspaceId, slug, format, attempt]);

  const games = gamesFor(format ?? "bo5");

  function changeFormat(next: SeriesFormat) {
    if (next === format) return;
    setSelected(null);
    if (!gamesFor(next).includes(phoneGame)) setPhoneGame(1);
    setFormat(next);
  }

  function onSelect(role: Role, game: GameNumber, cell: ChampionCell) {
    const same = selected && selected.role === role && selected.game === game && selected.championId === cell.championId;
    if (same) {
      setSelected(null);
      return;
    }
    setSelected({ role, game, championId: cell.championId });
    track("champion-detail-opened", { role, champion: cell.championId });
  }

  const closeDetail = useCallback(() => setSelected(null), []);

  function onPlayed(r: MarkPlayedResponse) {
    setPlan(r.plan);
    const before = coverage ? scrimCounts(coverage) : new Map<string, number>();
    setDrawFrom(before);
    setDelays(drawDelays(before, r.coverage));
    setCoverage(r.coverage);
    setFocal(r.coverage.unrehearsed);
    if (r.coverage.format !== format) {
      skipFetch.current = r.coverage.format;
      setFormat(r.coverage.format);
    }
  }

  const title = `${coverage?.team.name ?? teamName} vs ${coverage?.opponent.name ?? opponentName}`;

  return (
    <div className="container">
      <header className="map-head grid12">
        <h1 className="display map-head__title">{title}</h1>
        <FocalCount value={coverage ? coverage.unrehearsed : focal} label={FOCAL_LABEL} />
      </header>

      <div className="map-body grid12">
        <section className="map-main" aria-label="Rehearsal map">
          <div className="map-tools">
            <FormatToggle value={format ?? "bo5"} onChange={changeFormat} disabled={!workspaceId} />
            <GameTabs games={games} value={phoneGame} onChange={setPhoneGame} controls={GRID_ID} />
          </div>
          {error ? (
            <p className="error-line" role="alert">
              <CircleAlert size={18} strokeWidth={1.5} aria-hidden="true" />
              {error}
              <button type="button" className="text-link" onClick={() => setAttempt((n) => n + 1)}>
                Try again
              </button>
            </p>
          ) : null}
          <CoverageGrid
            id={GRID_ID}
            coverage={coverage}
            players={coverage?.players ?? []}
            games={games}
            champions={champions}
            phoneGame={phoneGame}
            selected={selected}
            onSelect={onSelect}
            drawFrom={drawFrom}
            delays={delays}
            label={`Likely picks of ${coverage?.opponent.name ?? opponentName} by player and game`}
          />
        </section>

        <aside className="rail" aria-label="Scrim plan">
          <PlanRail
            workspaceId={workspaceId}
            opponentSlug={slug}
            format={format ?? "bo5"}
            plan={plan}
            champions={champions}
            onPlan={setPlan}
            onPlayed={onPlayed}
          />
          {selected && coverage ? (
            <ChampionDetail
              key={`${selected.role}:${selected.championId}`}
              role={selected.role}
              championId={selected.championId}
              coverage={coverage}
              games={games}
              champions={champions}
              onClose={closeDetail}
            />
          ) : null}
        </aside>
      </div>
    </div>
  );
}
