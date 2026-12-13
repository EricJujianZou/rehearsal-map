// The five role glyphs. Original drawings in the Lucide style (24 grid, stroke 1.5),
// not Riot's role icons (DESIGN.md rule 5).

import type { ReactNode } from "react";
import type { Role } from "@/lib/types";

export const ROLE_LABEL: Record<Role, string> = {
  top: "Top",
  jungle: "Jungle",
  mid: "Mid",
  bot: "Bot",
  support: "Support",
};

const GLYPHS: Record<Role, ReactNode> = {
  top: (
    <>
      <path d="M5 19V5h14" />
      <rect x="8" y="8" width="4" height="4" />
    </>
  ),
  jungle: (
    <>
      <path d="M12 3c-4 4-6 8-6 11a6 6 0 0 0 12 0c0-3-2-7-6-11z" />
      <path d="M12 21v-8" />
    </>
  ),
  mid: (
    <>
      <path d="M5 19 19 5" />
      <path d="M5 13v6h6" />
      <path d="M19 11V5h-6" />
    </>
  ),
  bot: (
    <>
      <path d="M19 5v14H5" />
      <rect x="12" y="12" width="4" height="4" />
    </>
  ),
  support: (
    <>
      <path d="M12 3l7 3v5c0 5-3.5 8-7 10-3.5-2-7-5-7-10V6z" />
      <path d="M12 9v6M9 12h6" />
    </>
  ),
};

interface Props {
  role: Role;
  size?: number;
  /** Give the glyph an accessible name. Leave off when the role is named next to it. */
  labelled?: boolean;
}

export function RoleIcon({ role, size = 20, labelled = false }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      data-role={role}
      {...(labelled ? { role: "img", "aria-label": ROLE_LABEL[role] } : { "aria-hidden": true })}
    >
      {labelled ? <title>{ROLE_LABEL[role]}</title> : null}
      {GLYPHS[role]}
    </svg>
  );
}
