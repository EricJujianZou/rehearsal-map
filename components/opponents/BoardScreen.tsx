"use client";

// Opponent board screen (/opponents/[slug]): the masthead with the sample, the button to the Map,
// and the bans and picks by game number.

import { ArrowRight, ChevronDown, CircleAlert } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { GameTabs } from "@/components/GameTabs";
import { api, errorMessage } from "@/lib/client/api";
import { track } from "@/lib/client/analytics";
import { useChampions } from "@/lib/client/champions";
import { trackRequest } from "@/lib/client/loading";
import { rememberSnapshot, rememberTeams, setLastOpponent, useTeamName } from "@/lib/client/prefs";
import type { GameNumber, OpponentTendencies } from "@/lib/types";
import { dateWithYear } from "./OpponentList";
import { BOARD_GAMES, TendencyBoard } from "./TendencyBoard";

const BOARD_ID = "tendency-board";

function Stat({ num, label }: { num: string | number; label: string }) {
  return (
    <span className="stat">
      <span className="stat__num">{num}</span>
      <span className="stat__label small">{label}</span>
    </span>
  );
}

/**
 * The stat row before the tendencies arrive: the real labels under static --line bars that are
 * one number line tall, so the board below does not move when the numbers come in. Bar widths
 * follow the values they stand for ("6", "41", "Jan 17 2026").
 */
const STAT_SKELETON: { label: string; width: string }[] = [
  { label: "series", width: "2ch" },
  { label: "games", width: "3ch" },
  { label: "first game", width: "11ch" },
  { label: "last game", width: "11ch" },
  { label: "tournaments", width: "2ch" },
];

function StatRowSkeleton() {
  return (
    <div className="stat-row" role="group" aria-label="Sample" aria-busy="true">
      {STAT_SKELETON.map((s) => (
        <span key={s.label} className="stat" aria-hidden="true">
          <span className="stat__num">
            <span className="stat__skel" style={{ width: s.width }} />
          </span>
          <span className="stat__label small">{s.label}</span>
        </span>
      ))}
    </div>
  );
}

function Tournaments({ names }: { names: string[] }) {
  const ref = useRef<HTMLDetailsElement>(null);

  // Close the list on Escape or a click outside it.
  useEffect(() => {
    function onPointer(e: PointerEvent) {
      const el = ref.current;
      if (el?.open && !el.contains(e.target as Node)) el.open = false;
    }
    function onKey(e: KeyboardEvent) {
      const el = ref.current;
      if (e.key === "Escape" && el?.open) {
        el.open = false;
        el.querySelector("summary")?.focus();
      }
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <details ref={ref} className="tournaments">
      <summary>
        <span className="stat__num">{names.length}</span>
        <span className="stat__label small">
          tournaments
          <ChevronDown size={14} strokeWidth={1.5} aria-hidden="true" />
        </span>
      </summary>
      <ul className="tournaments__list">
        {names.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
    </details>
  );
}

export function BoardScreen({ slug }: { slug: string }) {
  const champions = useChampions();
  const fallbackName = useTeamName(slug);
  const [data, setData] = useState<OpponentTendencies | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [phoneGame, setPhoneGame] = useState<GameNumber>(1);
  const opened = useRef(false);

  const name = data?.team.name ?? fallbackName;

  useEffect(() => {
    let live = true;
    setError(null);
    trackRequest(`Loading ${name}`, api.tendencies(slug))
      .then((t) => {
        if (!live) return;
        setData(t);
        rememberTeams([t.team]);
        rememberSnapshot(t.snapshot);
        setLastOpponent(slug);
        if (!opened.current) {
          opened.current = true;
          track("opponent-opened", { opponent: slug });
        }
      })
      .catch((e) => {
        if (live) setError(errorMessage(e));
      });
    return () => {
      live = false;
    };
    // The loading label uses the name known when the request starts; a later name must not refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, attempt]);

  return (
    <div className="container board-page">
      <header className="board-head grid12">
        <h1 className="display board-head__title">{name}</h1>
        <Link href={`/vs/${slug}`} className="btn btn--accent board-head__cta">
          Map vs {name}
          <ArrowRight size={18} strokeWidth={1.5} aria-hidden="true" />
        </Link>
      </header>

      {data ? (
        <div className="stat-row" role="group" aria-label="Sample" aria-busy="false">
          <Stat num={data.series} label="series" />
          <Stat num={data.games} label="games" />
          <Stat num={dateWithYear(data.firstGame)} label="first game" />
          <Stat num={dateWithYear(data.lastGame)} label="last game" />
          {data.tournaments.length > 0 ? <Tournaments names={data.tournaments} /> : null}
        </div>
      ) : error ? null : (
        <StatRowSkeleton />
      )}

      {error ? (
        <p className="error-line" role="alert">
          <CircleAlert size={18} strokeWidth={1.5} aria-hidden="true" />
          {error}
          <button type="button" className="text-link" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </button>
        </p>
      ) : null}

      <section className="board-wrap" aria-label="Bans and picks by game">
        <GameTabs games={BOARD_GAMES} value={phoneGame} onChange={setPhoneGame} controls={BOARD_ID} />
        <TendencyBoard
          id={BOARD_ID}
          data={data}
          champions={champions}
          phoneGame={phoneGame}
          label={`${name} bans and picks by game number`}
        />
      </section>
    </div>
  );
}
