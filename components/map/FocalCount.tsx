"use client";

// The unrehearsed count, the one focal number on the Map. It ticks to a new value over 400ms
// with the DESIGN.md easing; the first value and reduced motion show the number at once.

import { useEffect, useRef, useState } from "react";
import { COUNT_TICK_MS, ease, prefersReducedMotion } from "@/lib/client/motion";

interface Props {
  value: number | null;
  label: string;
}

export function FocalCount({ value, label }: Props) {
  const [shown, setShown] = useState<number | null>(value);
  const shownRef = useRef<number | null>(value);

  useEffect(() => {
    const from = shownRef.current;
    if (value === null || from === null || from === value || prefersReducedMotion()) {
      shownRef.current = value;
      setShown(value);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / COUNT_TICK_MS);
      const next = Math.round(from + (value - from) * ease(t));
      shownRef.current = next;
      setShown(next);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      shownRef.current = value;
    };
  }, [value]);

  return (
    <div className="focal">
      <span className="focal__num display" data-testid="focal-count" data-value={value ?? ""}>
        {shown === null ? " " : shown}
      </span>
      <span className="small soft">{label}</span>
    </div>
  );
}
