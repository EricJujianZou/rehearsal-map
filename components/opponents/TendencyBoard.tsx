"use client";

// Opponent board: bans and picks by game number. Five columns, Game 1 to Game 5, each headed by
// its sample size. Rows: bans, then one row per role with the player and the top 3 picks.

import { Ban } from "lucide-react";
import { ChampionTile } from "@/components/ChampionTile";
import { RoleIcon } from "@/components/RoleIcon";
import type { ChampionMap } from "@/lib/client/champions";
import { ROLES, type GameNumber, type GameTendency, type OpponentTendencies, type Rate } from "@/lib/types";

export const BOARD_GAMES: GameNumber[] = [1, 2, 3, 4, 5];

interface Props {
  id: string;
  /** null while loading. */
  data: OpponentTendencies | null;
  champions: ChampionMap | null;
  /** The game column shown on phones. */
  phoneGame: GameNumber;
  label: string;
}

const gamesLabel = (n: number) => (n === 1 ? "1 game" : `${n} games`);

function Rates({ rates, champions, verb }: { rates: Rate[]; champions: ChampionMap | null; verb: string }) {
  return (
    <span className="board__tiles">
      {rates.map((r) => (
        <span key={r.championId} className="rate" data-champion={r.championId}>
          <ChampionTile
            championId={r.championId}
            champions={champions}
            size={32}
            labelled
            describe={`${verb} in ${r.count} of ${r.of} games`}
          />
          <span className="small mono soft" aria-hidden="true">
            {r.count}/{r.of}
          </span>
        </span>
      ))}
    </span>
  );
}

/** ARCH.md: up to 6 bans and the top 3 picks per cell. */
const BAN_SLOTS = 6;
const PICK_SLOTS = 3;

/**
 * Static --line blocks laid out like a filled cell (tile squares over a count line, and the
 * player line for picks), so every row already has its final height when the data arrives.
 */
function Skeleton({ slots, player = false }: { slots: number; player?: boolean }) {
  return (
    <>
      {player ? (
        <span className="board__player" aria-hidden="true">
          <span className="board__skeleton-name" />
        </span>
      ) : null}
      <span className="board__tiles" aria-hidden="true">
        {Array.from({ length: slots }, (_, i) => (
          <span key={i} className="rate">
            <span className="board__skeleton" />
            <span className="small mono soft">{" "}</span>
          </span>
        ))}
      </span>
    </>
  );
}

export function TendencyBoard({ id, data, champions, phoneGame, label }: Props) {
  const byGame = new Map<GameNumber, GameTendency>();
  for (const g of data?.byGame ?? []) byGame.set(g.game, g);

  return (
    <div id={id} className="board" role="table" aria-label={label} aria-busy={data === null}>
      <div role="row" className="board__row">
        <div role="columnheader" className="board__label board__label--head">
          <span className="sr-only">Row</span>
        </div>
        {BOARD_GAMES.map((g) => (
          <div
            key={g}
            role="columnheader"
            className="board__cell board__head"
            data-game={g}
            data-phone-hidden={g !== phoneGame}
          >
            <span className="board__game">Game {g}</span>
            <span className="small mono soft">{data ? gamesLabel(byGame.get(g)?.games ?? 0) : " "}</span>
          </div>
        ))}
      </div>

      <div role="row" className="board__row" data-kind="bans">
        <div role="rowheader" className="board__label">
          <Ban size={18} strokeWidth={1.5} aria-hidden="true" />
          <span className="sr-only">Bans</span>
        </div>
        {BOARD_GAMES.map((g) => {
          const t = byGame.get(g);
          return (
            <div key={g} role="cell" className="board__cell" data-game={g} data-phone-hidden={g !== phoneGame}>
              {data === null ? (
                <Skeleton slots={BAN_SLOTS} />
              ) : t ? (
                <Rates rates={t.bans} champions={champions} verb="banned" />
              ) : null}
            </div>
          );
        })}
      </div>

      {ROLES.map((role) => (
        <div key={role} role="row" className="board__row" data-role={role}>
          <div role="rowheader" className="board__label">
            <RoleIcon role={role} labelled />
          </div>
          {BOARD_GAMES.map((g) => {
            const picks = byGame.get(g)?.picks.find((p) => p.role === role);
            return (
              <div key={g} role="cell" className="board__cell" data-game={g} data-phone-hidden={g !== phoneGame}>
                {data === null ? (
                  <Skeleton slots={PICK_SLOTS} player />
                ) : picks ? (
                  <>
                    <span className="board__player">{picks.player}</span>
                    <Rates rates={picks.picks} champions={champions} verb="picked" />
                  </>
                ) : null}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
