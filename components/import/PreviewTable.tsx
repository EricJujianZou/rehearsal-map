"use client";

// Preview of the parsed sheet: line number, date, partner, side, result, then one column per role
// with the champion tile. Marked cells show the pasted text. On phones the table scrolls in its own
// box with the role columns only; date and partner move into the row header.

import { ChampionTile } from "@/components/ChampionTile";
import { ROLE_LABEL, RoleIcon } from "@/components/RoleIcon";
import { championName, type ChampionMap } from "@/lib/client/champions";
import { ROLES, type ImportPreview, type ParsedCell } from "@/lib/types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-12-14" to "Dec 14". */
export function shortDate(iso: string | null): string {
  if (!iso) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  return `${MONTHS[Number(m[2]) - 1] ?? m[2]} ${Number(m[3])}`;
}

function Cell({ cell, champions }: { cell: ParsedCell; champions: ChampionMap | null }) {
  if (cell.state === "flagged") {
    return <span className="preview__flag">{cell.raw}</span>;
  }
  if (!cell.championId) return null;
  return (
    <span className="preview__champ">
      <ChampionTile championId={cell.championId} champions={champions} size={24} />
      <span className="preview__champ-name">{championName(cell.championId, champions)}</span>
    </span>
  );
}

interface Props {
  preview: ImportPreview | null;
  champions: ChampionMap | null;
}

export function PreviewTable({ preview, champions }: Props) {
  const rows = preview?.rows ?? [];
  return (
    <div className="table-scroll" tabIndex={0} role="region" aria-label="Parsed games">
      <table className="preview" aria-busy={preview === null}>
        <thead>
          <tr>
            <th scope="col" className="preview__n">
              <span aria-hidden="true">#</span>
              <span className="sr-only">Line</span>
            </th>
            <th scope="col" className="preview__wide">Date</th>
            <th scope="col" className="preview__wide preview__partner">Partner</th>
            <th scope="col" className="preview__wide">Side</th>
            <th scope="col" className="preview__wide">Result</th>
            {ROLES.map((role) => (
              <th scope="col" key={role}>
                <span className="preview__role-head">
                  <RoleIcon role={role} size={16} />
                </span>{" "}
                {ROLE_LABEL[role]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.row} data-row={r.row}>
              <th scope="row" className="preview__n">
                {r.row}
                <span className="preview__rowmeta">
                  <span>{shortDate(r.playedOn)}</span>
                  <span>{r.partner ?? ""}</span>
                </span>
              </th>
              <td className="preview__wide preview__date">{shortDate(r.playedOn)}</td>
              <td className="preview__wide">{r.partner ?? ""}</td>
              <td className="preview__wide">
                {r.side ? (
                  <span className="side-label">
                    <span className={`side side--${r.side}`} aria-hidden="true" />
                    {r.side === "blue" ? "Blue" : "Red"}
                  </span>
                ) : null}
              </td>
              <td className="preview__wide">{r.result === "win" ? "Win" : r.result === "loss" ? "Loss" : ""}</td>
              {ROLES.map((role) => {
                const cell = r.cells.find((c) => c.role === role);
                return (
                  <td key={role} data-role={role} data-state={cell?.state ?? "empty"}>
                    {cell ? <Cell cell={cell} champions={champions} /> : null}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
