"use client";

// Phone game selector (720px and less): one game column at a time on the Map grid and the board.

import { useRef, type CSSProperties, type KeyboardEvent } from "react";
import type { GameNumber } from "@/lib/types";

interface Props {
  games: GameNumber[];
  value: GameNumber;
  onChange: (game: GameNumber) => void;
  controls: string;
}

export function GameTabs({ games, value, onChange, controls }: Props) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const i = games.indexOf(value);
    let next = -1;
    if (e.key === "ArrowRight") next = (i + 1) % games.length;
    else if (e.key === "ArrowLeft") next = (i - 1 + games.length) % games.length;
    if (next < 0) return;
    e.preventDefault();
    onChange(games[next]);
    refs.current[next]?.focus();
  }

  return (
    <div
      className="game-tabs"
      role="tablist"
      aria-label="Game"
      onKeyDown={onKeyDown}
      style={{ "--games": games.length } as CSSProperties}
    >
      {games.map((g, i) => (
        <button
          key={g}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="tab"
          className="toggle"
          aria-selected={g === value}
          aria-controls={controls}
          tabIndex={g === value ? 0 : -1}
          onClick={() => onChange(g)}
        >
          {/* Five 40px buttons on a phone fit the number only; the word stays in the name. */}
          <span className="sr-only">Game</span> {g}
        </button>
      ))}
    </div>
  );
}
