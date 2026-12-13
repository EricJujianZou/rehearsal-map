import { describe, expect, it } from "vitest";
import { GET, dynamic, runtime } from "@/app/api/health/route";

describe("GET /api/health", () => {
  it("returns ok without touching the snapshot or the database", async () => {
    const res = GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect([runtime, dynamic]).toEqual(["nodejs", "force-dynamic"]);
  });
});
