"use client";

// Bo5 and Bo3 segmented control.

import type { SeriesFormat } from "@/lib/types";

const FORMATS: { value: SeriesFormat; label: string }[] = [
  { value: "bo5", label: "Bo5" },
  { value: "bo3", label: "Bo3" },
];

interface Props {
  value: SeriesFormat;
  onChange: (format: SeriesFormat) => void;
  disabled?: boolean;
}

export function FormatToggle({ value, onChange, disabled = false }: Props) {
  return (
    <div className="segmented" role="group" aria-label="Series format">
      {FORMATS.map((f) => (
        <button
          key={f.value}
          type="button"
          className="toggle"
          aria-pressed={value === f.value}
          disabled={disabled}
          onClick={() => {
            if (f.value !== value) onChange(f.value);
          }}
        >
          {f.label}
        </button>
      ))}
    </div>
  );
}
