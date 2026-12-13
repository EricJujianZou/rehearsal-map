"use client";

// Opponents list: one full-row link per opponent, name in display-2, stats number over label.

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { OpponentSummary, SnapshotInfo } from "@/lib/types";
import { shortDate } from "@/components/import/PreviewTable";

const SKELETON_ROWS = 3;

interface Props {
  /** null while loading. */
  opponents: OpponentSummary[] | null;
  /** Workspace team name, for the "series vs <team>" label. */
  teamName: string;
}

function yearOf(iso: string): string {
  return /^\d{4}/.exec(iso)?.[0] ?? "";
}

/** "Oct 30 2026". */
export function dateWithYear(iso: string): string {
  const year = yearOf(iso);
  return year ? `${shortDate(iso)} ${year}` : shortDate(iso);
}

export function OpponentList({ opponents, teamName }: Props) {
  if (opponents === null) {
    return (
      <ul className="opp-list" aria-label="Opponents" aria-busy="true">
        {/* Same boxes as a real row (name line, then three number-over-label stats), so a row
            keeps its height when the list arrives, on phones too where the stats wrap below. */}
        {Array.from({ length: SKELETON_ROWS }, (_, i) => (
          <li key={i} className="opp-row opp-row--skeleton" aria-hidden="true">
            <span className="opp-row__name display-2">
              <span className="opp-skeleton" />
            </span>
            <span className="opp-row__stats">
              {["series", "games", "last played"].map((label) => (
                <span key={label} className="stat">
                  <span className="stat__num">
                    <span className="stat__skel" />
                  </span>
                  <span className="stat__label small">{label}</span>
                </span>
              ))}
            </span>
          </li>
        ))}
      </ul>
    );
  }

  if (opponents.length === 0) {
    return <p className="source-line">No opponents in the snapshot.</p>;
  }

  return (
    <ul className="opp-list" aria-label="Opponents" aria-busy="false">
      {opponents.map((o) => {
        const statsId = `opp-${o.team.slug}-stats`;
        // The link holds only the team name, so its accessible name equals its visible text
        // (WCAG 2.5.3). Its ::after covers the whole row, so the row still opens the board.
        return (
          <li key={o.team.slug} className="opp-row" data-opponent={o.team.slug}>
            <Link
              href={`/opponents/${o.team.slug}`}
              className="opp-row__name opp-row__link display-2"
              aria-describedby={statsId}
            >
              {o.team.name}
            </Link>
            <span id={statsId} className="opp-row__stats">
              <span className="stat">
                <span className="stat__num">{o.seriesVsUs}</span>
                <span className="stat__label small">series vs {teamName}</span>
              </span>
              <span className="stat">
                <span className="stat__num">{o.games}</span>
                <span className="stat__label small">games</span>
              </span>
              <span className="stat">
                <span className="stat__num">{dateWithYear(o.lastPlayed)}</span>
                <span className="stat__label small">last played</span>
              </span>
            </span>
            <ArrowRight className="opp-row__arrow" size={24} strokeWidth={1.5} aria-hidden="true" />
          </li>
        );
      })}
    </ul>
  );
}

/** The Leaguepedia source line under the list. */
export function SourceLine({ snapshot }: { snapshot: SnapshotInfo | null }) {
  if (!snapshot) return null;
  return (
    <p className="source-line small">
      {snapshot.games} pro games from{" "}
      <a href={snapshot.sourceUrl} target="_blank" rel="noreferrer">
        {snapshot.source}
      </a>
      , licensed{" "}
      <a href={snapshot.licenseUrl} target="_blank" rel="noreferrer">
        {snapshot.license}
      </a>
      , {dateWithYear(snapshot.firstGame)} to {dateWithYear(snapshot.lastGame)}, patch {snapshot.latestPatch}.
    </p>
  );
}
