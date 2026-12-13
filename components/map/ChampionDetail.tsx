"use client";

// Champion detail panel, opened from a grid row and laid over the plan rail: official games,
// scrim games and record, the forecast per game, and the simulation count behind it.

import { X } from "lucide-react";
import { useEffect, useRef, type CSSProperties } from "react";
import { ChampionTile } from "@/components/ChampionTile";
import { ROLE_LABEL } from "@/components/RoleIcon";
import { championName, type ChampionMap } from "@/lib/client/champions";
import type { ChampionCell, CoverageMap, GameNumber, Role } from "@/lib/types";

interface Props {
  role: Role;
  championId: string;
  coverage: CoverageMap;
  games: GameNumber[];
  champions: ChampionMap | null;
  onClose: () => void;
}

export function ChampionDetail({ role, championId, coverage, games, champions, onClose }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const name = championName(championId, champions);
  const player = coverage.players.find((p) => p.role === role)?.name ?? ROLE_LABEL[role];

  // Same champion in the same role: every game cell where it is a likely pick.
  const perGame = new Map<GameNumber, ChampionCell>();
  for (const cell of coverage.cells) {
    if (cell.role !== role) continue;
    const hit = cell.champions.find((c) => c.championId === championId);
    if (hit) perGame.set(cell.game, hit);
  }
  const any = perGame.values().next().value as ChampionCell | undefined;

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <section id="champion-detail" className="detail" role="dialog" aria-modal="false" aria-label={`${name}, ${player}`}>
      <div className="detail__head">
        <ChampionTile championId={championId} champions={champions} size={28} />
        <div className="detail__who">
          <span className="detail__name">{name}</span>
          <span className="small soft">
            {player}, {ROLE_LABEL[role].toLowerCase()}
          </span>
        </div>
        <button ref={closeRef} type="button" className="icon-btn detail__close" aria-label="Close" onClick={onClose}>
          <X size={18} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>

      {any ? (
        <div className="detail__stats">
          <div className="stat">
            <span className="stat__num">{any.officialGames}</span>
            <span className="stat__label small">official games</span>
          </div>
          <div className="stat">
            <span className="stat__num">{any.scrimGames}</span>
            <span className="stat__label small">scrim games</span>
          </div>
          <div className="stat">
            <span className="stat__num">
              {any.scrimWins + any.scrimLosses > 0 ? `${any.scrimWins}W ${any.scrimLosses}L` : " "}
            </span>
            <span className="stat__label small">scrim record</span>
          </div>
        </div>
      ) : null}

      <div className="detail__forecast" style={{ "--games": games.length } as CSSProperties} role="group" aria-label="Forecast by game">
        {games.map((g) => {
          const hit = perGame.get(g);
          return (
            <div key={g}>
              <span className="stat__num">{hit ? `${Math.round(hit.p * 100)}%` : " "}</span>
              <span className="stat__label small">Game {g}</span>
            </div>
          );
        })}
      </div>

      <p className="small soft">{coverage.simulations.toLocaleString("en-US")} simulated series</p>
    </section>
  );
}
