"use client";

// Planned blocks: per game, five champion tiles in role order with a state bar under each,
// W and L toggles, and a Played button per block.

import { Check, CircleAlert } from "lucide-react";
import { ChampionTile } from "@/components/ChampionTile";
import { ROLE_LABEL } from "@/components/RoleIcon";
import type { ChampionMap } from "@/lib/client/champions";
import type { GameResult, PickReason, Plan } from "@/lib/types";

const REASON_WORDS: Record<PickReason, string> = {
  unrehearsed: "no scrim games yet",
  thin: "1 or 2 scrim games",
  comfort: "comfort pick",
};

interface Props {
  plan: Plan;
  champions: ChampionMap | null;
  results: Record<number, (GameResult | null)[]>;
  onResult: (blockIndex: number, gameIndex: number, result: GameResult | null) => void;
  onPlayed: (blockIndex: number) => void;
  playing: number | null;
  error: { block: number; message: string } | null;
}

export function BlockList({ plan, champions, results, onResult, onPlayed, playing, error }: Props) {
  return (
    <ol className="blocks" aria-label="Scrim blocks">
      {plan.blocks.map((block) => {
        const played = block.playedAt !== null;
        const busy = playing === block.index;
        const blockResults = results[block.index] ?? [];
        return (
          <li key={block.index} className="block" data-block={block.label} data-played={played}>
            <div className="block__head">
              <span className="block__label">{block.label}</span>
              {played ? (
                <span className="block__done">
                  <Check size={18} strokeWidth={1.5} aria-hidden="true" />
                  Played
                </span>
              ) : (
                <button
                  type="button"
                  className="btn"
                  disabled={playing !== null}
                  aria-busy={busy}
                  onClick={() => onPlayed(block.index)}
                >
                  Played
                </button>
              )}
            </div>
            {error && error.block === block.index ? (
              <p className="error-line" role="alert">
                <CircleAlert size={18} strokeWidth={1.5} aria-hidden="true" />
                {error.message}
              </p>
            ) : null}
            <ol className="block__games">
              {block.games.map((game) => {
                const result = blockResults[game.index] ?? null;
                const label = `${block.label} game ${game.index + 1}`;
                return (
                  <li key={game.index} className="pgame" data-game={game.index + 1}>
                    <span className="pgame__n small">{game.index + 1}</span>
                    <div className="pgame__tiles">
                      {game.picks.map((pick) => (
                        <span key={pick.role} className="pick" data-reason={pick.reason}>
                          <ChampionTile
                            championId={pick.championId}
                            champions={champions}
                            size={28}
                            labelled
                            describe={`${ROLE_LABEL[pick.role].toLowerCase()}, ${REASON_WORDS[pick.reason]}`}
                          />
                          <span className={`pick__bar pick__bar--${pick.reason}`} aria-hidden="true" />
                        </span>
                      ))}
                    </div>
                    <div className="wl" role="group" aria-label={`${label} result`}>
                      <button
                        type="button"
                        className="toggle"
                        aria-pressed={result === "win"}
                        aria-label={`${label} win`}
                        disabled={played || busy}
                        onClick={() => onResult(block.index, game.index, result === "win" ? null : "win")}
                      >
                        W
                      </button>
                      <button
                        type="button"
                        className="toggle"
                        aria-pressed={result === "loss"}
                        aria-label={`${label} loss`}
                        disabled={played || busy}
                        onClick={() => onResult(block.index, game.index, result === "loss" ? null : "loss")}
                      >
                        L
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>
          </li>
        );
      })}
    </ol>
  );
}
