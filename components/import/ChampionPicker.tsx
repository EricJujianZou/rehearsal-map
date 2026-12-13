"use client";

// Champion picker: a modal <dialog> with a search input over GET /api/champions names and aliases.
// The search starts with the pasted text, so "Kas" lists Kassadin first.

import { Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ChampionTile } from "@/components/ChampionTile";
import { searchChampions, type ChampionMap } from "@/lib/client/champions";

interface Props {
  /** Pasted text of the cell being fixed; null when the picker is closed. */
  raw: string | null;
  label: string;
  champions: ChampionMap | null;
  onPick: (championId: string) => void;
  onClose: () => void;
}

export function ChampionPicker({ raw, label, champions, onPick, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const open = raw !== null;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open) {
      setQuery(raw ?? "");
      // jsdom has no showModal; the open attribute is enough there.
      if (typeof dialog.showModal === "function") {
        if (!dialog.open) dialog.showModal();
      } else {
        dialog.setAttribute("open", "");
      }
      requestAnimationFrame(() => inputRef.current?.select());
    } else if (dialog.open || dialog.hasAttribute("open")) {
      if (typeof dialog.close === "function") dialog.close();
      else dialog.removeAttribute("open");
    }
  }, [open, raw]);

  const results = open ? searchChampions(champions, query, 8) : [];

  return (
    <dialog
      ref={ref}
      className="picker"
      aria-label={label}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        // A click on the backdrop lands on the dialog itself.
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="picker__head">
        <Search size={18} strokeWidth={1.5} aria-hidden="true" />
        <input
          ref={inputRef}
          className="picker__input"
          type="search"
          value={query}
          aria-label="Champion name"
          spellCheck={false}
          autoComplete="off"
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && results[0]) {
              e.preventDefault();
              onPick(results[0].id);
            }
          }}
        />
        <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
          <X size={18} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>
      <ul className="picker__list" aria-label="Champions">
        {results.map((c) => (
          <li key={c.id}>
            <button type="button" className="picker__item" onClick={() => onPick(c.id)}>
              <ChampionTile championId={c.id} champions={champions} size={28} />
              <span>{c.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </dialog>
  );
}
