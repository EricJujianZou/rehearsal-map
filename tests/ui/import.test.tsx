// @vitest-environment jsdom
// Import screen (/): sample sheet, fix list, picker, Save, loading state and error state.

import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ImportScreen } from "@/components/import/ImportScreen";
import { currentLoadingLabel } from "@/lib/client/loading";
import type { ImportPreview, ImportPreviewRequest } from "@/lib/types";
import { fixtures, mockApi, mockUmami, resetClientState, storeWorkspaceId, type Call } from "./mock-api";

const SAMPLE = fixtures.workspaceCreate.sampleSheet;

/** The preview fixture with the cells named in the request's fixes set to "fixed". */
function previewFor(call: Call): ImportPreview {
  const body = call.body as ImportPreviewRequest;
  const base = structuredClone(fixtures.importPreview) as ImportPreview;
  for (const fix of body.fixes) {
    const cell = base.rows.find((r) => r.row === fix.row)?.cells.find((c) => c.role === fix.role);
    if (cell) {
      cell.state = "fixed";
      cell.championId = fix.championId;
      cell.suggestions = [];
    }
  }
  base.flagged = base.rows.flatMap((r) => r.cells).filter((c) => c.state === "flagged").length;
  return base;
}

function previewRoute(call: Call) {
  if (call.method === "POST" && call.path.endsWith("/import/preview")) return { status: 200, body: previewFor(call) };
  return undefined;
}

const previews = (calls: Call[]) => calls.filter((c) => c.path.endsWith("/import/preview"));

beforeEach(() => {
  resetClientState();
});

afterEach(() => {
  cleanup();
});

describe("Import screen", () => {
  it("creates a workspace on a first visit and parses the sample sheet", async () => {
    const calls = mockApi(previewRoute);
    render(<ImportScreen />);

    const save = await screen.findByRole("button", { name: `Save ${fixtures.importPreview.games} games` });
    // No stored id: the screen creates a workspace and never asks for an old one.
    expect(calls.filter((c) => c.path === "/api/workspaces").map((c) => c.method)).toEqual(["POST"]);
    expect(calls.some((c) => c.path.startsWith("/api/w/") && c.method === "GET")).toBe(false);
    expect(previews(calls)[0].body).toEqual({ text: SAMPLE.text, fixes: [] });

    // The paste box is titled with the sample file name.
    const box = screen.getByLabelText(SAMPLE.name) as HTMLTextAreaElement;
    expect(box.value).toBe(SAMPLE.text);
    expect(box.getAttribute("spellcheck")).toBe("false");

    const table = screen.getByRole("table");
    expect(table.querySelectorAll("tbody tr")).toHaveLength(fixtures.importPreview.rows.length);
    expect(table.querySelector('tr[data-row="3"] td[data-role="jungle"]')?.textContent).toBe("Sejuanni");

    const fixList = screen.getByRole("list", { name: "Cells to fix" });
    const rows = within(fixList).getAllByRole("listitem");
    expect(rows.map((r) => r.querySelector("s")?.textContent)).toEqual(["Sejuanni", "Naut/Rell"]);
    expect(save.className).toContain("btn--accent");
    expect(screen.queryByTestId("opponents-link")).toBeNull();
  });

  it("fixes each marked cell with its first suggestion, saves, and shows the Opponents link", async () => {
    storeWorkspaceId();
    const ws = { status: 200, body: { ...fixtures.workspace, lastImport: null } };
    const calls = mockApi((c) => (c.method === "GET" && c.path.startsWith("/api/w/") ? ws : previewRoute(c)));
    const events = mockUmami();
    const user = userEvent.setup();
    render(<ImportScreen />);

    const fixList = await screen.findByRole("list", { name: "Cells to fix" });
    for (const row of within(fixList).getAllByRole("listitem")) {
      const first = row.querySelector("button.suggestion") as HTMLButtonElement;
      await user.click(first);
      expect(first.getAttribute("aria-pressed")).toBe("true");
    }

    await waitFor(() =>
      expect(previews(calls).at(-1)?.body).toEqual({
        text: SAMPLE.text,
        fixes: [
          { row: 3, role: "jungle", championId: "Sejuani" },
          { row: 3, role: "support", championId: "Nautilus" },
        ],
      }),
    );
    // Fixed rows stay in the list with their choice pressed.
    await waitFor(() =>
      expect(screen.getByRole("table").querySelector('tr[data-row="3"] td[data-role="jungle"]')?.getAttribute("data-state")).toBe(
        "fixed",
      ),
    );
    const rows = within(screen.getByRole("list", { name: "Cells to fix" })).getAllByRole("listitem");
    expect(rows.map((r) => r.getAttribute("data-fixed"))).toEqual(["true", "true"]);

    await user.click(screen.getByRole("button", { name: "Save 2 games" }));
    const link = await screen.findByTestId("opponents-link");
    expect(link.getAttribute("href")).toBe("/opponents");
    expect(link.className).toContain("btn--accent");

    const post = calls.find((c) => c.method === "POST" && c.path.endsWith("/scrims"));
    expect(post?.body).toEqual({
      text: SAMPLE.text,
      fixes: [
        { row: 3, role: "jungle", championId: "Sejuani" },
        { row: 3, role: "support", championId: "Nautilus" },
      ],
    });
    expect(events).toContainEqual({ name: "scrims-saved", data: { games: fixtures.scrimsSave.saved, fixed: 2 } });
    // The link takes the Save button's place until the next edit.
    expect(screen.queryByRole("button", { name: "Save 2 games" })).toBeNull();
  });

  it("picks a champion from the search dialog", async () => {
    const calls = mockApi(previewRoute);
    const user = userEvent.setup();
    render(<ImportScreen />);

    await user.click(await screen.findByRole("button", { name: "Search champions for row 3, jungle" }));
    const dialog = await screen.findByRole("dialog", { hidden: true });
    const input = within(dialog).getByRole("searchbox", { name: "Champion name", hidden: true }) as HTMLInputElement;
    expect(input.value).toBe("Sejuanni");

    await user.clear(input);
    await user.type(input, "j4");
    await user.click(within(dialog).getByRole("button", { name: "Jarvan IV", hidden: true }));

    await waitFor(() =>
      expect((previews(calls).at(-1)?.body as ImportPreviewRequest).fixes).toEqual([
        { row: 3, role: "jungle", championId: "JarvanIV" },
      ]),
    );
    const row = document.querySelector('.fix-row[data-row="3"][data-role="jungle"]') as HTMLElement;
    const pressed = within(row).getByRole("button", { pressed: true });
    expect(pressed.className).toBe("suggestion");
    // The accessible name starts with the visible champion name, and no aria-label overrides it.
    expect(within(row).getByRole("button", { name: "Jarvan IV for row 3, jungle" })).toBe(pressed);
    expect(pressed.hasAttribute("aria-label")).toBe(false);
  });

  it("names an edited sheet Pasted sheet and drops fixes on changed lines", async () => {
    const calls = mockApi(previewRoute);
    const user = userEvent.setup();
    render(<ImportScreen />);

    const first = (await screen.findAllByRole("button", { name: /for row 3, jungle$/ }))[0];
    await user.click(first);
    await waitFor(() => expect((previews(calls).at(-1)?.body as ImportPreviewRequest).fixes).toHaveLength(1));

    const box = screen.getByLabelText(SAMPLE.name);
    await user.type(box, "x");
    expect(screen.getByLabelText("Pasted sheet")).toBe(box);
    await waitFor(() => {
      const body = previews(calls).at(-1)?.body as ImportPreviewRequest;
      expect(body.text).toBe(`${SAMPLE.text}x`);
      // The last line (row 3) changed, so its fix is gone.
      expect(body.fixes).toEqual([]);
    });
  });

  it("shows the busy table and the loading label while the preview runs", async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((r) => {
      release = r;
    });
    mockApi(async (c) => {
      if (c.path.endsWith("/import/preview")) {
        await gate;
        return previewRoute(c);
      }
      return undefined;
    });
    render(<ImportScreen />);

    await waitFor(() => expect(currentLoadingLabel()).toBe("Reading sheet"), { timeout: 2000 });
    expect(screen.getByRole("table").getAttribute("aria-busy")).toBe("true");
    expect((screen.getByRole("button", { name: "Save" }) as HTMLButtonElement).disabled).toBe(true);
    // Skeleton rows hold the fix list's place; they are hidden from the accessibility tree.
    const skeleton = document.querySelector(".fix-list--skeleton") as HTMLElement;
    expect(skeleton.getAttribute("aria-hidden")).toBe("true");
    expect(skeleton.querySelectorAll(".fix-row")).toHaveLength(3);
    expect(screen.queryByRole("list", { name: "Cells to fix" })).toBeNull();

    release();
    await screen.findByRole("button", { name: "Save 2 games" });
    expect(screen.getByRole("table").getAttribute("aria-busy")).toBe("false");
    expect(document.querySelector(".fix-list--skeleton")).toBeNull();
    expect(screen.getByRole("list", { name: "Cells to fix" })).toBeTruthy();
  });

  it("shows the server's message when the sheet is too large", async () => {
    mockApi((c) =>
      c.path.endsWith("/import/preview")
        ? { status: 413, body: { error: { code: "too_large", message: "The sheet is over 200 KB." } } }
        : undefined,
    );
    render(<ImportScreen />);
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("The sheet is over 200 KB.");
    // No preview is coming, so the skeleton rows go.
    expect(document.querySelector(".fix-list--skeleton")).toBeNull();
  });
});
