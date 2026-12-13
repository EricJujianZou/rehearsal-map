// @vitest-environment jsdom
// Header on every screen: the loading status line and the theme toggle.
// The design audit failed the header at 720px and narrower because the toggle moved 84px when
// the status line showed (DESIGN.md Motion: the loading status never moves layout). jsdom does
// no layout, so the second test reads the phone rules from app/globals.css.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Header } from "@/components/Header";
import { trackRequest } from "@/lib/client/loading";
import { resetClientState } from "./mock-api";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

beforeEach(() => {
  resetClientState();
});

afterEach(() => {
  cleanup();
});

/** The body of the first `@media (max-width: 720px)` block that contains `selector`. */
function phoneBlock(css: string, selector: string): string {
  const marker = "@media (max-width: 720px) {";
  let at = css.indexOf(marker);
  while (at !== -1) {
    let depth = 0;
    let end = at + marker.length - 1;
    for (; end < css.length; end++) {
      if (css[end] === "{") depth++;
      else if (css[end] === "}" && --depth === 0) break;
    }
    const body = css.slice(at + marker.length, end);
    if (body.includes(selector)) return body;
    at = css.indexOf(marker, end);
  }
  throw new Error(`no max-width 720px block holds ${selector}`);
}

/** The declarations of `selector { ... }` inside `block`. */
function rule(block: string, selector: string): string {
  const start = block.indexOf(`${selector} {`);
  expect(start).toBeGreaterThan(-1);
  return block.slice(start, block.indexOf("}", start));
}

describe("Header", () => {
  it("shows the loading label in the status line after 500ms and clears it when the request ends", async () => {
    render(<Header />);
    const status = screen.getByRole("status");
    const toggle = screen.getByRole("button", { name: "Dark theme" });
    expect(status.textContent).toBe("");
    // Status line and toggle share the header row on desktop; the toggle comes last.
    expect(status.nextElementSibling).toBe(toggle);

    let finish: () => void = () => {};
    const request = trackRequest("Opening workspace", new Promise<void>((r) => (finish = r)));
    await waitFor(() => expect(status.textContent).toBe("Opening workspace"), { timeout: 2000 });
    finish();
    await request;
    await waitFor(() => expect(status.textContent).toBe(""));
  });

  it("keeps the theme toggle in place on phones whether or not the status line shows", () => {
    const css = readFileSync(resolve(__dirname, "../../app/globals.css"), "utf8");
    const block = phoneBlock(css, ".site-header__inner");

    const inner = rule(block, ".site-header__inner");
    const columns = /grid-template-columns:\s*([^;]+);/.exec(inner)?.[1].trim() ?? "";
    const tracks = columns.split(/\s+(?![^(]*\))/);
    expect(tracks).toHaveLength(2);
    // The column that holds the toggle and the status line has a fixed width, never auto.
    expect(tracks[1]).toMatch(/^\d+px$/);

    const status = rule(block, ".site-status");
    const statusMax = /max-width:\s*(\d+)px/.exec(status)?.[1];
    expect(`${statusMax}px`).toBe(tracks[1]);

    expect(rule(block, ".site-header .theme-toggle")).toMatch(/justify-self:\s*end/);
  });
});
