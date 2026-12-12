// API smoke test from ARCH.md Tests step 6: starts the built app on a free port with a temp
// database, calls every endpoint in demo order and checks the numbers the demo depends on.
// test.sh runs it after `npm run build`, once no endpoint is a scaffold stub.
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

const freePort = () =>
  new Promise((resolve) => {
    const s = createServer();
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });

const port = await freePort();
const dir = mkdtempSync(join(tmpdir(), "rehearsal-map-smoke-"));
const base = `http://127.0.0.1:${port}`;
const server = spawn("npx", ["next", "start", "-p", String(port), "-H", "127.0.0.1"], {
  env: { ...process.env, APP_DB_PATH: join(dir, "app.db"), PORT: String(port) },
  stdio: ["ignore", "pipe", "pipe"],
  detached: true,
});
let serverLog = "";
server.stdout.on("data", (d) => (serverLog += d));
server.stderr.on("data", (d) => (serverLog += d));

const stop = () => {
  try {
    process.kill(-server.pid, "SIGTERM");
  } catch {}
  rmSync(dir, { recursive: true, force: true });
};

function check(cond, message) {
  if (!cond) throw new Error(message);
}

async function call(method, path, body, expectStatus) {
  const res = await fetch(base + path, {
    method,
    headers: body ? { "content-type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  check(res.status === expectStatus, `${method} ${path}: status ${res.status}, expected ${expectStatus}: ${text.slice(0, 300)}`);
  check(res.headers.get("x-stub") === null, `${method} ${path}: still a scaffold stub`);
  console.log(`ok ${method} ${path} ${res.status}`);
  return JSON.parse(text);
}

try {
  for (let i = 0; ; i++) {
    try {
      if ((await fetch(`${base}/api/health`)).ok) break;
    } catch {}
    check(i < 60, `server did not start on port ${port}:\n${serverLog.slice(-2000)}`);
    await new Promise((r) => setTimeout(r, 1000));
  }

  const created = await call("POST", "/api/workspaces", { teamSlug: "cloud9" }, 201);
  const id = created.workspace.id;
  const text = created.sampleSheet.text;
  const w = `/api/w/${id}`;

  const preview = await call("POST", `${w}/import/preview`, { text, fixes: [] }, 200);
  check(preview.games === 40, `preview games ${preview.games}, expected 40`);
  check(preview.flagged === 3, `preview flagged ${preview.flagged}, expected 3`);
  const fixes = preview.rows.flatMap((r) =>
    r.cells
      .filter((c) => c.state === "flagged")
      .map((c) => ({ row: r.row, role: c.role, championId: c.suggestions[0] })),
  );
  check(fixes.length === 3 && fixes.every((f) => f.championId), `expected 3 flagged cells with suggestions, got ${JSON.stringify(fixes)}`);

  await call("POST", `${w}/scrims`, { text, fixes }, 201);

  const first = await call("GET", w, null, 200);
  check(first.workspace.scrimGames === 40, `scrimGames ${first.workspace.scrimGames}, expected 40`);
  check(first.latestPlan === null, "latestPlan should be null before a plan exists");

  await call("GET", "/api/opponents?team=cloud9", null, 200);
  await call("GET", "/api/opponents/team-liquid/tendencies", null, 200);

  const before = await call("GET", `${w}/coverage?opponent=team-liquid&format=bo5`, null, 200);

  const plan = await call(
    "POST",
    `${w}/plans`,
    {
      opponentSlug: "team-liquid",
      format: "bo5",
      blocks: ["Tue", "Wed", "Thu"].map((label) => ({ label, games: 3 })),
    },
    201,
  );

  const played = await call("POST", `${w}/plans/${plan.id}/blocks/0/played`, { results: ["win", "loss", "win"] }, 200);
  check(
    played.coverage.unrehearsed < before.unrehearsed,
    `unrehearsed ${played.coverage.unrehearsed} after the block, expected below ${before.unrehearsed}`,
  );

  const after = await call("GET", w, null, 200);
  check(after.latestPlan?.blocks?.[0]?.playedAt, "latestPlan.blocks[0].playedAt is not set");
  check(after.workspace.scrimGames === 43, `scrimGames ${after.workspace.scrimGames}, expected 43`);

  await call("GET", "/api/health", null, 200);
  console.log("API smoke test passed");
  stop();
} catch (e) {
  console.error(`API smoke test failed: ${e.message}`);
  stop();
  process.exit(1);
}
