"use client";

// Header on every screen: wordmark, Import, Opponents, Map (to the last opponent),
// the loading status line and the theme toggle.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLoadingLabel } from "@/lib/client/loading";
import { useLastOpponent } from "@/lib/client/prefs";
import { ThemeToggle } from "./ThemeToggle";

export function Header() {
  const pathname = usePathname() ?? "/";
  const status = useLoadingLabel();
  const lastOpponent = useLastOpponent();
  const mapHref = lastOpponent ? `/vs/${lastOpponent}` : "/opponents";

  const current = (active: boolean) => (active ? ({ "aria-current": "page" } as const) : {});

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Link href="/" className="wordmark">
          Rehearsal Map
        </Link>
        <nav className="site-nav" aria-label="Screens">
          <Link href="/" {...current(pathname === "/")}>
            Import
          </Link>
          <Link href="/opponents" {...current(pathname.startsWith("/opponents"))}>
            Opponents
          </Link>
          <Link href={mapHref} {...current(pathname.startsWith("/vs/"))}>
            Map
          </Link>
        </nav>
        <p className="site-status small" role="status" aria-live="polite">
          {status ?? ""}
        </p>
        <ThemeToggle />
      </div>
    </header>
  );
}
