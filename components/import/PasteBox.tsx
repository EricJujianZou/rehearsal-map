"use client";

// The pasted sheet: a plain textarea titled with the file name, 6 lines tall, editable.

interface Props {
  title: string;
  value: string;
  onChange: (text: string) => void;
}

export function PasteBox({ title, value, onChange }: Props) {
  return (
    <div className="paste">
      <label htmlFor="paste-text" className="paste__title small mono">
        {title}
      </label>
      <textarea
        id="paste-text"
        className="paste__text"
        value={value}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        wrap="off"
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
