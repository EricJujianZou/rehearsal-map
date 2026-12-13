"use client";

// Plan rail on the Map: day keys, games per block, Plan, the projected count and the block list.

import { ArrowRight, CircleAlert, Minus, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/client/api";
import { track } from "@/lib/client/analytics";
import type { ChampionMap } from "@/lib/client/champions";
import { trackRequest } from "@/lib/client/loading";
import type { GameResult, MarkPlayedResponse, Plan, SeriesFormat } from "@/lib/types";
import { BlockList } from "./BlockList";
import { DAYS, DayKeys } from "./DayKeys";

const MIN_GAMES = 1;
const MAX_GAMES = 6;
const DEFAULT_GAMES = 3;

interface Props {
  workspaceId: string | null;
  opponentSlug: string;
  format: SeriesFormat;
  plan: Plan | null;
  champions: ChampionMap | null;
  onPlan: (plan: Plan) => void;
  onPlayed: (response: MarkPlayedResponse, blockIndex: number) => void;
}

export function PlanRail({ workspaceId, opponentSlug, format, plan, champions, onPlan, onPlayed }: Props) {
  const [days, setDays] = useState<string[]>([]);
  const [perBlock, setPerBlock] = useState(DEFAULT_GAMES);
  const [planning, setPlanning] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [results, setResults] = useState<Record<number, (GameResult | null)[]>>({});
  const [playing, setPlaying] = useState<number | null>(null);
  const [playError, setPlayError] = useState<{ block: number; message: string } | null>(null);

  // A plan loaded from the workspace (return visit) sets the keys it was made with.
  const planId = plan?.id ?? null;
  useEffect(() => {
    if (!plan) return;
    setDays(plan.blocks.map((b) => b.label));
    if (plan.blocks[0]) setPerBlock(Math.min(MAX_GAMES, Math.max(MIN_GAMES, plan.blocks[0].games.length)));
    setResults({});
    setPlayError(null);
    // Only a different plan resets the keys; a Played response keeps them.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planId]);

  function toggleDay(day: string) {
    setDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));
  }

  async function makePlan() {
    if (!workspaceId || days.length === 0) return;
    const ordered = DAYS.filter((d) => days.includes(d));
    setPlanning(true);
    setPlanError(null);
    try {
      const label = ordered.length === 1 ? "Planning 1 block" : `Planning ${ordered.length} blocks`;
      const created = await trackRequest(
        label,
        api.createPlan(workspaceId, {
          opponentSlug,
          format,
          blocks: ordered.map((d) => ({ label: d, games: perBlock })),
        }),
      );
      track("plan-created", {
        blocks: created.blocks.length,
        games: created.blocks.reduce((n, b) => n + b.games.length, 0),
        after: created.unrehearsedAfter,
      });
      onPlan(created);
    } catch (e) {
      setPlanError(errorMessage(e));
    } finally {
      setPlanning(false);
    }
  }

  function setResult(blockIndex: number, gameIndex: number, result: GameResult | null) {
    setResults((prev) => {
      const games = plan?.blocks[blockIndex]?.games.length ?? 0;
      const row = prev[blockIndex] ? [...prev[blockIndex]] : Array.from({ length: games }, () => null);
      row[gameIndex] = result;
      return { ...prev, [blockIndex]: row };
    });
  }

  async function markPlayed(blockIndex: number) {
    if (!workspaceId || !plan) return;
    const block = plan.blocks[blockIndex];
    if (!block) return;
    const body = block.games.map((g) => results[blockIndex]?.[g.index] ?? null);
    setPlaying(blockIndex);
    setPlayError(null);
    try {
      const r = await trackRequest(
        `Recording ${block.label}`,
        api.markPlayed(workspaceId, plan.id, blockIndex, { results: body }),
      );
      track("block-played", { block: blockIndex, unrehearsed: r.coverage.unrehearsed });
      onPlayed(r, blockIndex);
    } catch (e) {
      setPlayError({ block: blockIndex, message: errorMessage(e) });
    } finally {
      setPlaying(null);
    }
  }

  return (
    <div className="rail__form">
      <DayKeys value={days} onToggle={toggleDay} disabled={planning} />
      <div className="rail__row">
        <div className="stepper">
          <span className="stepper__controls">
            <button
              type="button"
              className="icon-btn"
              aria-label="Fewer games per block"
              disabled={planning || perBlock <= MIN_GAMES}
              onClick={() => setPerBlock((n) => Math.max(MIN_GAMES, n - 1))}
            >
              <Minus size={16} strokeWidth={1.5} aria-hidden="true" />
            </button>
            <output className="stepper__value" aria-live="polite" aria-label="Games per block">
              {perBlock}
            </output>
            <button
              type="button"
              className="icon-btn"
              aria-label="More games per block"
              disabled={planning || perBlock >= MAX_GAMES}
              onClick={() => setPerBlock((n) => Math.min(MAX_GAMES, n + 1))}
            >
              <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </span>
          <span className="small soft">games per block</span>
        </div>
        <button
          type="button"
          className="btn btn--accent rail__plan"
          disabled={planning || days.length === 0 || !workspaceId}
          aria-busy={planning}
          onClick={makePlan}
        >
          Plan
        </button>
      </div>

      {planError ? (
        <p className="error-line" role="alert">
          <CircleAlert size={18} strokeWidth={1.5} aria-hidden="true" />
          {planError}
        </p>
      ) : null}

      {plan ? (
        <>
          <div className="projected">
            <span className="projected__count" data-testid="projected">
              <span>{plan.unrehearsedBefore}</span>
              <ArrowRight size={18} strokeWidth={1.5} aria-hidden="true" />
              <span className="sr-only"> to </span>
              <span>{plan.unrehearsedAfter}</span>
            </span>
            <span className="small soft">unrehearsed after every block</span>
          </div>
          <BlockList
            plan={plan}
            champions={champions}
            results={results}
            onResult={setResult}
            onPlayed={markPlayed}
            playing={playing}
            error={playError}
          />
        </>
      ) : null}
    </div>
  );
}
