"use client";

// The Rehearsal Map grid: five players down, Game 1 to Game 5 (or 3) across. Each cell lists up to
// 4 likely picks with tile, name, probability, tally and scrim record, tinted by rehearsal state.
// Every cell reserves 4 rows so nothing shifts when coverage arrives or changes.

import type { CSSProperties } from "react";
import { ChampionTile } from "@/components/ChampionTile";
import { ROLE_LABEL, RoleIcon } from "@/components/RoleIcon";
import { TallyMark } from "@/components/TallyMark";
import { championName, type ChampionMap } from "@/lib/client/champions";
import {
  MAX_CHAMPIONS_PER_CELL,
  ROLES,
  type ChampionCell,
  type CoverageCell,
  type CoverageMap,
  type GameNumber,
  type Player,
  type Role,
} from "@/lib/types";

export function gamesFor(format: "bo3" | "bo5"): GameNumber[] {
  return format === "bo3" ? [1, 2, 3] : [1, 2, 3, 4, 5];
}

export const pickKey = (role: Role, championId: string) => `${role}:${championId}`;
export const cellKey = (role: Role, game: GameNumber) => `${role}:${game}`;

interface Props {
  id: string;
  coverage: CoverageMap | null;
  players: Player[];
  games: GameNumber[];
  champions: ChampionMap | null;
  phoneGame: GameNumber;
  selected: { role: Role; game: GameNumber; championId: string } | null;
  onSelect: (role: Role, game: GameNumber, cell: ChampionCell) => void;
  /** Scrim games per role and champion before the last Played, for the tally draw. */
  drawFrom: Map<string, number> | null;
  /** Draw delay per cell, 40ms apart in reading order. */
  delays: Map<string, number> | null;
  label: string;
}

function record(c: ChampionCell): string {
  if (c.scrimWins + c.scrimLosses === 0) return "";
  return `${c.scrimWins}W ${c.scrimLosses}L`;
}

export function CoverageGrid({
  id,
  coverage,
  players,
  games,
  champions,
  phoneGame,
  selected,
  onSelect,
  drawFrom,
  delays,
  label,
}: Props) {
  const byCell = new Map<string, CoverageCell>();
  for (const c of coverage?.cells ?? []) byCell.set(cellKey(c.role, c.game), c);
  const playerFor = (role: Role) => players.find((p) => p.role === role)?.name ?? ROLE_LABEL[role];

  return (
    <div
      id={id}
      className="cov"
      role="table"
      aria-label={label}
      aria-busy={coverage === null}
      style={{ "--games": games.length } as CSSProperties}
    >
      <div role="row" className="cov__row">
        <div role="columnheader" className="cov__corner">
          <span className="sr-only">Player</span>
        </div>
        {games.map((g) => (
          <div key={g} role="columnheader" className="cov__game" data-phone-hidden={g !== phoneGame}>
            Game {g}
          </div>
        ))}
      </div>

      {ROLES.map((role) => (
        <div key={role} role="row" className="cov__row" data-role={role}>
          <div role="rowheader" className="cov__player">
            <span className="cov__player-role">
              <RoleIcon role={role} labelled />
            </span>
            <span className="cov__player-name">{playerFor(role)}</span>
          </div>
          {games.map((g) => {
            const cell = byCell.get(cellKey(role, g));
            const delay = delays?.get(cellKey(role, g)) ?? 0;
            return (
              <div
                key={g}
                role="cell"
                className="cov__cell"
                data-game={g}
                data-phone-hidden={g !== phoneGame}
              >
                {coverage === null ? (
                  <>
                    <div className="cov__skeleton" />
                    <div className="cov__skeleton" />
                  </>
                ) : (
                  (cell?.champions ?? []).slice(0, MAX_CHAMPIONS_PER_CELL).map((c) => {
                    const from = drawFrom?.get(pickKey(role, c.championId));
                    const isSelected =
                      selected !== null &&
                      selected.role === role &&
                      selected.game === g &&
                      selected.championId === c.championId;
                    return (
                      <button
                        key={c.championId}
                        type="button"
                        className={`champ-row champ-row--${c.status}`}
                        data-status={c.status}
                        data-champion={c.championId}
                        aria-expanded={isSelected}
                        aria-controls={isSelected ? "champion-detail" : undefined}
                        onClick={() => onSelect(role, g, c)}
                      >
                        <ChampionTile championId={c.championId} champions={champions} size={28} />
                        <span className="champ-row__name">{championName(c.championId, champions)}</span>
                        <span className="champ-row__p small">{Math.round(c.p * 100)}%</span>
                        <span className="champ-row__record small">
                          <TallyMark
                            games={c.scrimGames}
                            status={c.status}
                            animateFrom={from !== undefined && from < c.scrimGames ? from : undefined}
                            delayMs={delay}
                          />
                          <span>{record(c)}</span>
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
