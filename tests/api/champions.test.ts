import { afterEach, describe, expect, it, vi } from "vitest";
import type { ChampionsFile, ChampionsResponse } from "@/lib/types";
import { GET } from "@/app/api/champions/route";
import { setSnapshotData } from "@/lib/server/snapshot";
import { fixtureChampions } from "./fixtures/champions";
import { fixtureSnapshot } from "./fixtures/snapshot";
import { expectError, read, setupApi, useFixtures } from "./helpers";

setupApi();

describe("GET /api/champions", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    useFixtures();
  });

  it("returns every champion with the Data Dragon version and a one-day cache header", async () => {
    const res = await GET();
    expect(res.headers.get("cache-control")).toBe("public, max-age=86400");
    const { status, body } = await read<ChampionsResponse>(res);
    expect(status).toBe(200);
    expect(body.ddragonVersion).toBe(fixtureChampions.ddragonVersion);
    expect(body.champions).toEqual(fixtureChampions.champions);
    expect(body.champions.find((c) => c.id === "JarvanIV")?.aliases).toContain("j4");
  });

  it("answers 500 internal and logs the stack when the data is broken", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    setSnapshotData({ snapshot: fixtureSnapshot, champions: { ddragonVersion: "1", champions: "none" } as unknown as ChampionsFile });
    const body = await expectError(GET(), 500, "internal");
    expect(body.error.message).not.toMatch(/champions\.json/);
    expect(log).toHaveBeenCalled();
    expect(String(log.mock.calls[0][0])).toMatch(/Bad snapshot data/);
  });
});
