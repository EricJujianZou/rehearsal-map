"use client";

// Seven day keys, Mon to Sun, as toggle buttons. Each pressed day becomes one scrim block.

export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

interface Props {
  value: string[];
  onToggle: (day: string) => void;
  disabled?: boolean;
}

export function DayKeys({ value, onToggle, disabled = false }: Props) {
  return (
    <div className="day-keys" role="group" aria-label="Scrim days">
      {DAYS.map((d) => (
        <button
          key={d}
          type="button"
          className="toggle"
          aria-pressed={value.includes(d)}
          disabled={disabled}
          onClick={() => onToggle(d)}
        >
          {d}
        </button>
      ))}
    </div>
  );
}
