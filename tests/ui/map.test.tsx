// @vitest-environment jsdom
// Map screen (/vs/[slug]): coverage, plan, Played, loading state and error state against the ARCH.md examples.

import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { MapScreen } from "@/components/map/MapScreen";
import { currentLoadingLabel } from "@/lib/client/loading";
import { fixtures, mockApi, mockUmami, resetClientState, storeWorkspaceId } from "./mock-api";

const WS = fixtures.workspace.workspace.id;

// The workspace fixture carries a plan for Team Liquid. Most tests start with no plan, like a first visit.
const noPlan = { status: 200, body: { ...fixtures.workspace, latestPlan: null } };

beforeEach(() => {
  resetClientState();
  storeWorkspaceId();
});

afterEach(() => {
  cleanup();
});

async function focalValue(): Promise<string | undefined> {
  return (await screen.findByTestId("focal-count")).dataset.value;
}

describe("Map screen", () => {
  it("loads the workspace, then the Bo5 coverage, and shows the focal count", async () => {
    const calls = mockApi((c) => (c.method === "GET" && c.path === `/api/w/${WS}` ? noPlan : undefined));
    const events = mockUmami();
    render(<MapScreen slug="team-liquid" />);

    await waitFor(async () => expect(await focalValue()).toBe(String(fixtures.coverage.unrehearsed)));

    const cov = calls.find((c) => c.path.includes("/coverage"));
    expect(cov?.path).toBe(`/api/w/${WS}/coverage?opponent=team-liquid&format=bo5`);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Cloud9 vs Team Liquid");

    const table = screen.getByRole("table");
    const gameHeads = within(table)
      .getAllByRole("columnheader")
      .filter((h) => /Game \d/.test(h.textContent ?? ""));
    expect(gameHeads).toHaveLength(5);
    expect(within(table).getAllByRole("rowheader")).toHaveLength(5);
    expect(table.getAttribute("aria-busy")).toBe("false");

    // Jungle Game 4 holds three likely picks; Nidalee has no scrim game.
    const nidalee = table.querySelector('[data-game="4"] [data-champion="Nidalee"]');
    expect(nidalee?.getAttribute("data-status")).toBe("none");

    expect(events).toContainEqual({
      name: "map-viewed",
      data: { opponent: "team-liquid", format: "bo5", unrehearsed: fixtures.coverage.unrehearsed },
    });
    // No plan yet: no block list and Plan stays off until a day is chosen.
    expect(screen.queryByRole("list", { name: "Scrim blocks" })).toBeNull();
    expect((screen.getByRole("button", { name: "Plan" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("switches to Bo3 and asks for the Bo3 coverage", async () => {
    const calls = mockApi((c) => (c.method === "GET" && c.path === `/api/w/${WS}` ? noPlan : undefined));
    const user = userEvent.setup();
    render(<MapScreen slug="team-liquid" />);
    await waitFor(async () => expect(await focalValue()).toBe("14"));

    await user.click(screen.getByRole("button", { name: "Bo3" }));
    await waitFor(() => expect(calls.some((c) => c.path.endsWith("format=bo3"))).toBe(true));
    const heads = within(screen.getByRole("table"))
      .getAllByRole("columnheader")
      .filter((h) => /Game \d/.test(h.textContent ?? ""));
    expect(heads).toHaveLength(3);
  });

  it("makes a plan from the day keys and shows the projected count", async () => {
    const calls = mockApi((c) => (c.method === "GET" && c.path === `/api/w/${WS}` ? noPlan : undefined));
    const events = mockUmami();
    const user = userEvent.setup();
    render(<MapScreen slug="team-liquid" />);
    await waitFor(async () => expect(await focalValue()).toBe("14"));

    await user.click(screen.getByRole("button", { name: "Tue" }));
    await user.click(screen.getByRole("button", { name: "Thu" }));
    await user.click(screen.getByRole("button", { name: "Wed" }));
    expect(screen.getByRole("button", { name: "Tue" }).getAttribute("aria-pressed")).toBe("true");
    await user.click(screen.getByRole("button", { name: "Plan" }));

    const post = await waitFor(() => {
      const c = calls.find((x) => x.method === "POST" && x.path.endsWith("/plans"));
      expect(c).toBeDefined();
      return c!;
    });
    // Blocks go in week order whatever order the keys were pressed in.
    expect(post.body).toEqual({
      opponentSlug: "team-liquid",
      format: "bo5",
      blocks: [
        { label: "Tue", games: 3 },
        { label: "Wed", games: 3 },
        { label: "Thu", games: 3 },
      ],
    });

    const projected = await screen.findByTestId("projected");
    expect(projected.textContent).toBe(`${fixtures.planCreate.unrehearsedBefore} to ${fixtures.planCreate.unrehearsedAfter}`);
    const blocks = screen.getByRole("list", { name: "Scrim blocks" });
    expect(blocks.querySelectorAll('[data-block="Tue"] .pgame')).toHaveLength(fixtures.planCreate.blocks[0].games.length);
    expect(blocks.querySelectorAll('[data-block="Tue"] .pgame')[0].querySelectorAll(".tile")).toHaveLength(5);
    expect(events.find((e) => e.name === "plan-created")?.data).toEqual({
      blocks: 1,
      games: fixtures.planCreate.blocks[0].games.length,
      after: fixtures.planCreate.unrehearsedAfter,
    });
  });

  it("restores the saved plan on a return visit and records a played block", async () => {
    const calls = mockApi();
    const events = mockUmami();
    const user = userEvent.setup();
    render(<MapScreen slug="team-liquid" />);
    await waitFor(async () => expect(await focalValue()).toBe("14"));

    // The workspace's latestPlan is for Team Liquid, so its block and day key come back.
    await screen.findByRole("list", { name: "Scrim blocks" });
    expect(screen.getByRole("button", { name: "Tue" }).getAttribute("aria-pressed")).toBe("true");
    await user.click(screen.getByRole("button", { name: "Tue game 1 win" }));
    expect(screen.getByRole("button", { name: "Tue game 1 win" }).getAttribute("aria-pressed")).toBe("true");

    await user.click(screen.getByRole("button", { name: "Played" }));

    await waitFor(async () => expect(await focalValue()).toBe(String(fixtures.blockPlayed.coverage.unrehearsed)));
    const post = calls.find((c) => c.method === "POST" && c.path.endsWith("/played"));
    expect(post?.path).toBe(`/api/w/${WS}/plans/${fixtures.workspace.latestPlan!.id}/blocks/0/played`);
    expect(post?.body).toEqual({ results: ["win"] });

    // Nidalee moved from none (red) to thin (amber), and her new tally stroke draws.
    const nidalee = document.querySelector('[data-game="4"] [data-champion="Nidalee"]');
    expect(nidalee?.getAttribute("data-status")).toBe("thin");
    expect(nidalee?.querySelector(".tally__stroke--new")).not.toBeNull();
    expect(screen.queryByRole("button", { name: "Played" })).toBeNull();
    expect(events).toContainEqual({
      name: "block-played",
      data: { block: 0, unrehearsed: fixtures.blockPlayed.coverage.unrehearsed },
    });
  });

  it("opens the champion detail from a grid row", async () => {
    mockApi((c) => (c.method === "GET" && c.path === `/api/w/${WS}` ? noPlan : undefined));
    const events = mockUmami();
    const user = userEvent.setup();
    render(<MapScreen slug="team-liquid" />);
    await waitFor(async () => expect(await focalValue()).toBe("14"));

    const row = document.querySelector('[data-game="1"] [data-champion="Vi"]') as HTMLButtonElement;
    await user.click(row);
    const detail = await screen.findByRole("dialog");
    expect(detail.textContent).toContain("Blaber");
    expect(row.getAttribute("aria-expanded")).toBe("true");
    expect(events).toContainEqual({ name: "champion-detail-opened", data: { role: "jungle", champion: "Vi" } });

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("shows skeleton rows and the loading label while the coverage request runs", async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((r) => {
      release = r;
    });
    mockApi(async (c) => {
      if (c.method === "GET" && c.path === `/api/w/${WS}`) return noPlan;
      if (c.path.includes("/coverage")) {
        await gate;
        return { status: 200, body: fixtures.coverage };
      }
      return undefined;
    });
    render(<MapScreen slug="team-liquid" />);

    const table = screen.getByRole("table");
    expect(table.getAttribute("aria-busy")).toBe("true");
    expect(table.querySelectorAll(".cov__skeleton").length).toBeGreaterThan(0);
    await waitFor(() => expect(currentLoadingLabel()).toBe("Loading the map"), { timeout: 2000 });

    release();
    await waitFor(() => expect(table.getAttribute("aria-busy")).toBe("false"));
    expect(currentLoadingLabel()).toBeNull();
  });

  it("shows the server's error message and loads again on Try again", async () => {
    let fail = true;
    const calls = mockApi((c) => {
      if (c.method === "GET" && c.path === `/api/w/${WS}`) return noPlan;
      if (c.path.includes("/coverage") && fail) {
        return { status: 404, body: { error: { code: "not_found", message: "No opponent with slug team-liquid." } } };
      }
      return undefined;
    });
    const user = userEvent.setup();
    render(<MapScreen slug="team-liquid" />);

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("No opponent with slug team-liquid.");

    fail = false;
    await user.click(within(alert).getByRole("button", { name: "Try again" }));
    await waitFor(async () => expect(await focalValue()).toBe("14"));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(calls.filter((c) => c.path.includes("/coverage")).length).toBeGreaterThanOrEqual(2);
  });
});
