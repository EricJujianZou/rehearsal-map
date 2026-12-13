"use client";

// Footer: only the attribution the licences require (Leaguepedia CC BY-SA, Riot notice)
// plus the source repo link.

import { useSnapshot } from "@/lib/client/prefs";

export const RIOT_NOTICE =
  "Rehearsal Map isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.";

export const REPO_URL = "https://github.com/EricJujianZou/rehearsal-map";

export function Footer() {
  const snapshot = useSnapshot();
  const sourceUrl = snapshot?.sourceUrl ?? "https://lol.fandom.com";
  const licenseUrl = snapshot?.licenseUrl ?? "https://www.fandom.com/licensing";
  const license = snapshot?.license ?? "CC BY-SA 3.0";

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="site-footer__inner small">
          <p>
            Pro match data from <a href={sourceUrl}>Leaguepedia</a>, licensed <a href={licenseUrl}>{license}</a>
            {snapshot ? `, games from ${snapshot.firstGame} to ${snapshot.lastGame}.` : "."}
          </p>
          <p>{RIOT_NOTICE}</p>
          <p>
            <a href={REPO_URL}>Source code</a>
          </p>
        </div>
      </div>
    </footer>
  );
}
