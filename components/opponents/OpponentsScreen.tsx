"use client";

// Opponents screen (/opponents): the teams the workspace team can prepare for, most played first.

import { CircleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/client/api";
import { trackRequest } from "@/lib/client/loading";
import { rememberSnapshot, rememberTeams } from "@/lib/client/prefs";
import { ensureWorkspace } from "@/lib/client/workspace";
import type { OpponentsResponse } from "@/lib/types";
import { OpponentList, SourceLine } from "./OpponentList";

export function OpponentsScreen() {
  const [data, setData] = useState<OpponentsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    setError(null);
    ensureWorkspace()
      .then((s) => trackRequest("Loading opponents", api.opponents(s.workspace.team.slug)))
      .then((r) => {
        if (!live) return;
        setData(r);
        rememberTeams([r.team, ...r.opponents.map((o) => o.team)]);
        rememberSnapshot(r.snapshot);
      })
      .catch((e) => {
        if (live) setError(errorMessage(e));
      });
    return () => {
      live = false;
    };
  }, [attempt]);

  return (
    <div className="container opponents">
      <h1 className="display">Opponents</h1>
      {error ? (
        <p className="error-line" role="alert">
          <CircleAlert size={18} strokeWidth={1.5} aria-hidden="true" />
          {error}
          <button type="button" className="text-link" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </button>
        </p>
      ) : null}
      {error && !data ? null : (
        <>
          <OpponentList opponents={data?.opponents ?? null} teamName={data?.team.name ?? "your team"} />
          <SourceLine snapshot={data?.snapshot ?? null} />
        </>
      )}
    </div>
  );
}
