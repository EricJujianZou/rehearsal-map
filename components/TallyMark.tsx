// Tally of scrim games: 3 slots, one stroke per game up to 3, and a slash across at 5 or more.
// With animateFrom set, only the strokes added since that count draw in (stroke-dashoffset, 250ms).

import type { CSSProperties } from "react";
import type { RehearsalStatus } from "@/lib/types";

interface Props {
  games: number;
  status: RehearsalStatus;
  /** Scrim games before the last Played. Strokes above this count draw in. */
  animateFrom?: number;
  /** Start delay of the draw, for the 40ms stagger between cells. */
  delayMs?: number;
}

const SLOTS = [5, 11, 17];
const STROKE_STEP_MS = 60;

export function TallyMark({ games, status, animateFrom, delayMs = 0 }: Props) {
  const filled = Math.min(games, 3);
  const before = animateFrom === undefined ? filled : Math.min(Math.max(animateFrom, 0), 3);
  const slash = games >= 5;
  const slashIsNew = slash && animateFrom !== undefined && animateFrom < 5;

  return (
    <svg
      className={`tally tally--${status}`}
      width="24"
      height="16"
      viewBox="0 0 24 16"
      role="img"
      aria-label={games === 1 ? "1 scrim game" : `${games} scrim games`}
      data-games={games}
    >
      {SLOTS.map((x, i) =>
        i >= filled || i >= before ? (
          <rect key={`slot-${i}`} className="tally__slot" x={x - 1.5} y={1.5} width={3} height={13} />
        ) : null,
      )}
      {SLOTS.slice(0, filled).map((x, i) => {
        const isNew = i >= before;
        return (
          <line
            key={`stroke-${i}-${isNew ? "new" : "old"}`}
            className={isNew ? "tally__stroke tally__stroke--new" : "tally__stroke"}
            x1={x}
            y1={15}
            x2={x}
            y2={1}
            pathLength={20}
            style={
              isNew ? ({ "--tally-delay": `${delayMs + (i - before) * STROKE_STEP_MS}ms` } as CSSProperties) : undefined
            }
          />
        );
      })}
      {slash ? (
        <line
          key={slashIsNew ? "slash-new" : "slash"}
          className={slashIsNew ? "tally__stroke tally__stroke--new" : "tally__stroke"}
          x1={2}
          y1={12}
          x2={21}
          y2={4}
          pathLength={20}
          style={
            slashIsNew
              ? ({ "--tally-delay": `${delayMs + (filled - before) * STROKE_STEP_MS}ms` } as CSSProperties)
              : undefined
          }
        />
      ) : null}
    </svg>
  );
}
