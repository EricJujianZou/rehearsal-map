"use client";

// Fix list: one row per marked cell. The pasted text is struck through, then up to 3 suggested
// champions and a search button that opens the champion picker. A fixed row stays in the list
// with its choice pressed, so the list does not jump while the coach works down it.

import { ArrowRight, Search } from "lucide-react";
import { ChampionTile } from "@/components/ChampionTile";
import { ROLE_LABEL, RoleIcon } from "@/components/RoleIcon";
import { championName, type ChampionMap } from "@/lib/client/champions";
import type { Role } from "@/lib/types";

export interface FixItem {
  row: number;
  role: Role;
  raw: string;
  /** Up to 3 champion ids from the preview, best first. */
  suggestions: string[];
  /** Champion id chosen for this cell, or null while it is open. */
  chosen: string | null;
}

interface Props {
  items: FixItem[];
  champions: ChampionMap | null;
  onChoose: (item: FixItem, championId: string | null) => void;
  onSearch: (item: FixItem) => void;
}

export function FixList({ items, champions, onChoose, onSearch }: Props) {
  if (items.length === 0) return null;
  return (
    <ul className="fix-list" aria-label="Cells to fix">
      {items.map((item) => {
        const choices = item.suggestions.slice(0, 3);
        if (item.chosen && !choices.includes(item.chosen)) choices.push(item.chosen);
        const where = `row ${item.row}, ${ROLE_LABEL[item.role].toLowerCase()}`;
        return (
          <li
            key={`${item.row}:${item.role}`}
            className={`fix-row${item.chosen ? "" : " fix-row--open"}`}
            data-row={item.row}
            data-role={item.role}
            data-fixed={item.chosen !== null}
          >
            <span className="fix-row__where">
              <span className="fix-row__n small mono">
                <span className="sr-only">Row </span>
                {item.row}
              </span>
              <span className="fix-row__role">
                <RoleIcon role={item.role} labelled />
              </span>
              <s className="fix-row__raw">{item.raw}</s>
              <ArrowRight className="fix-row__arrow" size={18} strokeWidth={1.5} aria-hidden="true" />
            </span>
            <span className="fix-row__choices">
              {choices.map((id) => {
                const pressed = item.chosen === id;
                return (
                  <button
                    key={id}
                    type="button"
                    className="suggestion"
                    aria-pressed={pressed}
                    aria-label={`${championName(id, champions)} for ${where}`}
                    onClick={() => onChoose(item, pressed ? null : id)}
                  >
                    <ChampionTile championId={id} champions={champions} size={28} />
                    <span>{championName(id, champions)}</span>
                  </button>
                );
              })}
              <button
                type="button"
                className="icon-btn"
                aria-label={`Search champions for ${where}`}
                aria-haspopup="dialog"
                onClick={() => onSearch(item)}
              >
                <Search size={18} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
