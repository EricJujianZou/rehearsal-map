"use client";

// Light and dark switch. The choice is saved in localStorage rehearsal-map.theme; the inline
// script in app/layout.tsx applies it before first paint.

import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { KEYS, writeKey } from "@/lib/client/prefs";

export function ThemeToggle() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.dataset.theme === "dark");
  }, []);

  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.dataset.theme = next ? "dark" : "light";
    writeKey(KEYS.theme, next ? "dark" : "light");
  }

  return (
    <button
      type="button"
      className="icon-btn theme-toggle"
      aria-label="Dark theme"
      aria-pressed={dark}
      onClick={toggle}
    >
      {dark ? <Sun size={18} strokeWidth={1.5} aria-hidden="true" /> : <Moon size={18} strokeWidth={1.5} aria-hidden="true" />}
    </button>
  );
}
