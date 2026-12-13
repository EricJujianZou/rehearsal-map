// @vitest-environment jsdom
// Opponents screen (/opponents) and Opponent board screen (/opponents/[slug]).

import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { BoardScreen } from "@/components/opponents/BoardScreen";
import { OpponentsScreen } from "@/components/opponents/OpponentsScreen";
import { currentLoadingLabel } from "@/lib/client/loading";
import { fixtures, mockApi, mockUmami, resetClientState, storeWorkspaceId } from "./mock-api";

const LIQUID = fixtures.opponents.opponents[0];
const SLUG = LIQUID.team.slug;

beforeEach(() => {
  resetClientState();
});

afterEach(() => {
  cleanup();
});

describe("Opponents screen", () => {
  it("loads the workspace, then lists opponents as full-row links with the source line", async () => {
    storeWorkspaceId();
    const calls = mockApi();
    render(<OpponentsScreen />);

    const row = await screen.findByRole("link", { name: LIQUID.team.name });
    expect(row.getAttribute("href")).toBe(`/opponents/${SLUG}`);
    // The link's visible text is its accessible name (WCAG 2.5.3); the stats sit beside it.
    expect(row.textContent).toBe(LIQUID.team.name);
    expect(row.hasAttribute("aria-label") || row.hasAttribute("aria-labelledby")).toBe(false);
    expect(row.closest("li")?.className).toContain("opp-row");
    expect(row.getAttribute("aria-describedby")).toBeTruthy();
    const stats = document.getElementById(row.getAttribute("aria-describedby") as string);
    expect(stats?.textContent).toContain(`${LIQUID.seriesVsUs}series vs ${fixtures.opponents.team.name}`);
    expect(stats?.textContent).toContain(`${LIQUID.games}games`);
    expect(stats?.textContent).toContain("Oct 30 2026last played");

    const paths = calls.map((c) => `${c.method} ${c.path}`);
    const ws = paths.indexOf(`GET /api/w/${fixtures.workspace.workspace.id}`);
    const list = paths.indexOf(`GET /api/opponents?team=${fixtures.workspace.workspace.team.slug}`);
    expect(ws).toBeGreaterThanOrEqual(0);
    expect(list).toBeGreaterThan(ws);

    const source = screen.getByRole("link", { name: fixtures.opponents.snapshot.source });
    expect(source.getAttribute("href")).toBe(fixtures.opponents.snapshot.sourceUrl);
    expect(screen.getByRole("list", { name: "Opponents" }).getAttribute("aria-busy")).toBe("false");
  });

  it("shows skeleton rows and the loading label while the list loads", async () => {
    storeWorkspaceId();
    let release: () => void = () => {};
    const gate = new Promise<void>((r) => {
      release = r;
    });
    mockApi(async (c) => {
      if (c.path.startsWith("/api/opponents")) await gate;
      return undefined;
    });
    render(<OpponentsScreen />);

    await waitFor(() => expect(currentLoadingLabel()).toBe("Loading opponents"), { timeout: 2000 });
    expect(screen.getByRole("list", { name: "Opponents" }).getAttribute("aria-busy")).toBe("true");
    release();
    await screen.findByRole("link", { name: LIQUID.team.name });
  });

  it("shows the error with Try again, and loads on retry", async () => {
    storeWorkspaceId();
    let fail = true;
    mockApi((c) =>
      c.path.startsWith("/api/opponents") && fail
        ? { status: 500, body: { error: { code: "internal", message: "The server could not read the snapshot." } } }
        : undefined,
    );
    const user = userEvent.setup();
    render(<OpponentsScreen />);

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("The server could not read the snapshot.");
    fail = false;
    await user.click(within(alert).getByRole("button", { name: "Try again" }));
    await screen.findByRole("link", { name: LIQUID.team.name });
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("Opponent board screen", () => {
  it("shows the masthead, the Map button and five game columns with their sample sizes", async () => {
    const calls = mockApi();
    const events = mockUmami();
    render(<BoardScreen slug={SLUG} />);

    const table = await screen.findByRole("table", { name: "Team Liquid bans and picks by game number" });
    await waitFor(() => expect(table.getAttribute("aria-busy")).toBe("false"));
    expect(calls.some((c) => c.path === `/api/opponents/${SLUG}/tendencies`)).toBe(true);

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Team Liquid");
    const cta = screen.getByRole("link", { name: "Map vs Team Liquid" });
    expect(cta.getAttribute("href")).toBe(`/vs/${SLUG}`);
    expect(cta.className).toContain("btn--accent");

    const heads = within(table)
      .getAllByRole("columnheader")
      .filter((h) => h.hasAttribute("data-game"))
      .map((h) => h.textContent);
    expect(heads).toEqual(["Game 141 games", "Game 20 games", "Game 30 games", "Game 40 games", "Game 51 game"]);

    // Bans in Game 1 with "count/of" under each tile.
    const bans = table.querySelector('[data-kind="bans"] [data-game="1"]') as HTMLElement;
    expect(within(bans).getByRole("img", { name: "Azir, banned in 17 of 41 games" })).toBeTruthy();
    expect(bans.textContent).toContain("17/41");

    // Role rows: the player, then the top picks.
    const jungle = table.querySelector('[data-role="jungle"] [data-game="1"]') as HTMLElement;
    expect(jungle.querySelector(".board__player")?.textContent).toBe("Josedeodo");
    expect(jungle.querySelectorAll(".rate")).toHaveLength(3);

    expect(events).toContainEqual({ name: "opponent-opened", data: { opponent: SLUG } });
  });

  it("keeps the tournaments behind a disclosure that Escape closes", async () => {
    mockApi();
    const user = userEvent.setup();
    render(<BoardScreen slug={SLUG} />);

    // The skeleton stat row shows the same labels before the data, so wait for the real row.
    await waitFor(() => expect(screen.getByRole("group", { name: "Sample" }).getAttribute("aria-busy")).toBe("false"));
    const sample = screen.getByRole("group", { name: "Sample" });
    const details = within(sample).getByText("tournaments").closest("details") as HTMLDetailsElement;
    expect(details.open).toBe(false);
    await user.click(details.querySelector("summary") as HTMLElement);
    expect(details.open).toBe(true);
    expect(details.querySelectorAll("li")).toHaveLength(fixtures.tendencies.tournaments.length);
    await user.keyboard("{Escape}");
    expect(details.open).toBe(false);
  });

  it("switches the phone game column with the game selector", async () => {
    mockApi();
    const user = userEvent.setup();
    render(<BoardScreen slug={SLUG} />);

    const table = await screen.findByRole("table");
    await waitFor(() => expect(table.getAttribute("aria-busy")).toBe("false"));
    const shown = () =>
      [...table.querySelectorAll('[data-kind="bans"] [data-game]')]
        .filter((c) => c.getAttribute("data-phone-hidden") === "false")
        .map((c) => c.getAttribute("data-game"));
    expect(shown()).toEqual(["1"]);
    await user.click(screen.getByRole("tab", { name: "Game 5" }));
    expect(shown()).toEqual(["5"]);
  });

  it("shows the loading label and the busy board, then the error for an unknown team", async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((r) => {
      release = r;
    });
    mockApi(async (c) => {
      if (c.path.endsWith("/tendencies")) {
        await gate;
        return { status: 404, body: { error: { code: "opponent_not_found", message: "No team named nobody." } } };
      }
      return undefined;
    });
    render(<BoardScreen slug="nobody" />);

    await waitFor(() => expect(currentLoadingLabel()).toBe("Loading Nobody"), { timeout: 2000 });
    expect(screen.getByRole("table").getAttribute("aria-busy")).toBe("true");
    // The stat row holds its place with placeholder bars under the real labels, so the board
    // does not move when the numbers arrive.
    const sample = screen.getByRole("group", { name: "Sample" });
    expect(sample.getAttribute("aria-busy")).toBe("true");
    expect(sample.querySelectorAll(".stat__skel")).toHaveLength(5);
    expect(within(sample).getByText("first game")).toBeTruthy();
    release();
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("No team named nobody.");
    // An error means no numbers are coming, so the placeholder row goes.
    expect(screen.queryByRole("group", { name: "Sample" })).toBeNull();
  });
});
