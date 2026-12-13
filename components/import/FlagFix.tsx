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

/** The sample sheet has 3 marked cells (PRODUCT.md demo story), so 3 rows hold their place. */
export const FIX_SKELETON_ROWS = 3;

/**
 * Static rows in --line that hold the fix list's place until the first preview returns, so the
 * paste box, Save and the table do not move when the list arrives. Same row box as a real row.
 */
export function FixListSkeleton({ rows = FIX_SKELETON_ROWS }: { rows?: number }) {
  return (
    <div className="fix-list fix-list--skeleton" aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="fix-row">
          <span className="fix-row__where">
            <span className="fix-row__n" />
            <span className="skel skel--role" />
            <span className="skel skel--raw" />
            <span className="skel skel--arrow" />
          </span>
          <span className="fix-row__choices">
            <span className="skel skel--suggestion" />
            <span className="skel skel--suggestion" />
            <span className="skel skel--icon-btn" />
          </span>
        </div>
      ))}
    </div>
  );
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
                // The name comes from the content, not aria-label, so it starts with the visible
                // champion name (WCAG 2.5.3). The tile is aria-hidden; the row goes in hidden text.
                return (
                  <button
                    key={id}
                    type="button"
                    className="suggestion"
                    aria-pressed={pressed}
                    onClick={() => onChoose(item, pressed ? null : id)}
                  >
                    <ChampionTile championId={id} champions={champions} size={28} />
                    <span>{championName(id, champions)}</span>{" "}
                    <span className="sr-only">for {where}</span>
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
