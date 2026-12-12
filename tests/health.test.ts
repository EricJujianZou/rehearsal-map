import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/health/route";

describe("GET /api/health", () => {
  it("answers ok: true without the stub header", async () => {
    const res = GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("x-stub")).toBeNull();
    expect(await res.json()).toEqual({ ok: true });
  });
});
