// Hand-written Snapshot fixture: Cloud9, Team Liquid and FlyQuest. Probabilities are made up, in the
// shape of the ARCH examples. Forecasts: cloud9 vs team-liquid, cloud9 vs flyquest, team-liquid vs cloud9.
// FlyQuest has no forecast as the forecast team, so it cannot own a workspace.
import type {
  ForecastRole,
  GameNumber,
  Player,
  Role,
  RolePool,
  Snapshot,
  SnapshotForecast,
  SnapshotInfo,
  SnapshotTeam,
} from "@/lib/types";
import { ROLES } from "@/lib/types";

export const fixtureInfo: SnapshotInfo = {
  fetchedAt: "2026-12-14T03:20:00Z",
  firstGame: "2026-01-17",
  lastGame: "2026-11-08",
  latestPatch: "26.20",
  ddragonVersion: "16.24.1",
  games: 912,
  source: "Leaguepedia",
  sourceUrl: "https://lol.fandom.com",
  license: "CC BY-SA 3.0",
  licenseUrl: "https://www.fandom.com/licensing",
};

type PerGame = Partial<Record<GameNumber, Record<string, number>>>;

/** Builds a forecast from per-role tables: game number to {championId: p}. */
export function forecast(
  team: string,
  opponent: string,
  table: Record<Role, PerGame>,
  seed = 20270112,
): SnapshotForecast {
  const roles: ForecastRole[] = ROLES.map((role) => ({
    role,
    games: ([1, 2, 3, 4, 5] as GameNumber[]).map((game) => ({
      game,
      champions: Object.entries(table[role][game] ?? {})
        .map(([championId, p]) => ({ championId, p }))
        .sort((a, b) => b.p - a.p),
    })),
  }));
  return { team, opponent, simulations: 4000, seed, roles };
}

function players(names: string[], games: number[]): Player[] {
  return ROLES.map((role, i) => ({ role, name: names[i], games: games[i] }));
}

function pools(table: Record<Role, Record<string, number>>): RolePool[] {
  return ROLES.map((role) => ({
    role,
    champions: Object.entries(table[role])
      .map(([championId, games]) => ({ championId, games, wins: Math.floor(games / 2) }))
      .sort((a, b) => b.games - a.games),
  }));
}

export const cloud9: SnapshotTeam = {
  team: { slug: "cloud9", name: "Cloud9" },
  players: players(["Thanatos", "Blaber", "Loki", "Tactical", "Vulcan"], [104, 107, 107, 107, 107]),
  pools: pools({
    top: { Rumble: 20, KSante: 15, Gnar: 10, Sion: 5, Ornn: 4, Renekton: 3, Aatrox: 2 },
    jungle: { Vi: 14, JarvanIV: 9, XinZhao: 6, LeeSin: 5, Sejuani: 3, Nidalee: 2 },
    mid: { Azir: 20, Orianna: 10, Taliyah: 6, TwistedFate: 4, Hwei: 3, Syndra: 3 },
    bot: { Varus: 15, Kaisa: 12, Ezreal: 8, MissFortune: 5, Draven: 3, Jinx: 2 },
    support: { Rell: 18, Nautilus: 12, Alistar: 10, Braum: 4, Leona: 3, Thresh: 2 },
  }),
  games: 107,
  series: 40,
  lastPlayed: "2026-11-08",
};

export const teamLiquid: SnapshotTeam = {
  team: { slug: "team-liquid", name: "Team Liquid" },
  players: players(["Morgan", "Josedeodo", "Quid", "Yeon", "CoreJJ"], [108, 108, 108, 108, 108]),
  pools: pools({
    top: { Rumble: 9, KSante: 7, Gnar: 5 },
    jungle: { Vi: 8, XinZhao: 6, Sejuani: 5 },
    mid: { Orianna: 10, Taliyah: 6, Azir: 5 },
    bot: { Varus: 11, Kaisa: 8, Ezreal: 6 },
    support: { Rell: 9, Nautilus: 8, Alistar: 6 },
  }),
  games: 108,
  series: 41,
  lastPlayed: "2026-10-30",
};

export const flyquest: SnapshotTeam = {
  team: { slug: "flyquest", name: "FlyQuest" },
  players: players(["Bwipo", "Inspired", "Quad", "Massu", "Busio"], [95, 95, 95, 95, 95]),
  pools: pools({
    top: { Gnar: 8 },
    jungle: { Vi: 7 },
    mid: { Azir: 9 },
    bot: { Varus: 6 },
    support: { Rell: 5 },
  }),
  games: 95,
  series: 38,
  lastPlayed: "2026-11-02",
};

/** Cloud9 players against Team Liquid. Top game 3 has five champions at 0.1 or more, so one is cut. */
export const c9VsTl = forecast("cloud9", "team-liquid", {
  top: {
    1: { Rumble: 0.34, KSante: 0.25, Gnar: 0.15, Renekton: 0.08, Sion: 0.05 },
    2: { KSante: 0.28, Gnar: 0.22, Rumble: 0.2, Sion: 0.09 },
    3: { Gnar: 0.25, Sion: 0.22, Ornn: 0.12, KSante: 0.11, Rumble: 0.105 },
    4: { Sion: 0.22, Ornn: 0.11, Aatrox: 0.1, Renekton: 0.09 },
    5: { Sion: 0.2, Ornn: 0.15, Aatrox: 0.12, Renekton: 0.05 },
  },
  jungle: {
    1: { Vi: 0.34, JarvanIV: 0.21, XinZhao: 0.12, LeeSin: 0.06 },
    2: { XinZhao: 0.25, LeeSin: 0.2, Sejuani: 0.12, Vi: 0.05 },
    3: { Sejuani: 0.2, Nidalee: 0.14, Skarner: 0.08 },
    4: { Nidalee: 0.18, Sejuani: 0.15, Skarner: 0.11 },
    5: { Nidalee: 0.16, Skarner: 0.13, Viego: 0.1 },
  },
  mid: {
    1: { Azir: 0.3, Orianna: 0.25, TwistedFate: 0.1 },
    2: { Orianna: 0.2, Taliyah: 0.18, Syndra: 0.12 },
    3: { Hwei: 0.2, Taliyah: 0.14, TwistedFate: 0.12 },
    4: { Hwei: 0.2, Corki: 0.1 },
    5: { Taliyah: 0.14, Ahri: 0.11 },
  },
  bot: {
    1: { Varus: 0.4, Kaisa: 0.3 },
    2: { Kaisa: 0.2, MissFortune: 0.15, Ezreal: 0.13 },
    3: { Ezreal: 0.13, MissFortune: 0.12, Draven: 0.1 },
    4: { Draven: 0.16, Jinx: 0.12 },
    5: { Draven: 0.16, Jinx: 0.1 },
  },
  support: {
    1: { Rell: 0.4, Nautilus: 0.3 },
    2: { Nautilus: 0.2, Alistar: 0.18 },
    3: { Braum: 0.19, Alistar: 0.11 },
    4: { Braum: 0.19, Leona: 0.1 },
    5: { Braum: 0.17, Thresh: 0.12 },
  },
});

const c9VsFly = forecast(
  "cloud9",
  "flyquest",
  {
    top: { 1: { Rumble: 0.5 }, 2: { KSante: 0.5 }, 3: { Gnar: 0.5 }, 4: { Sion: 0.5 }, 5: { Ornn: 0.5 } },
    jungle: { 1: { Vi: 0.5 }, 2: { JarvanIV: 0.5 }, 3: { XinZhao: 0.5 }, 4: { LeeSin: 0.5 }, 5: { Sejuani: 0.5 } },
    mid: { 1: { Azir: 0.5 }, 2: { Orianna: 0.5 }, 3: { Taliyah: 0.5 }, 4: { Hwei: 0.5 }, 5: { Syndra: 0.5 } },
    bot: { 1: { Varus: 0.5 }, 2: { Kaisa: 0.5 }, 3: { Ezreal: 0.5 }, 4: { Draven: 0.5 }, 5: { Jinx: 0.5 } },
    support: { 1: { Rell: 0.5 }, 2: { Nautilus: 0.5 }, 3: { Alistar: 0.5 }, 4: { Braum: 0.5 }, 5: { Leona: 0.5 } },
  },
  20270113,
);

const tlVsC9 = forecast(
  "team-liquid",
  "cloud9",
  {
    top: { 1: { Rumble: 0.4 } },
    jungle: { 1: { Vi: 0.4 } },
    mid: { 1: { Orianna: 0.4 } },
    bot: { 1: { Varus: 0.4 } },
    support: { 1: { Rell: 0.4 } },
  },
  20270114,
);

export const fixtureSnapshot: Snapshot = {
  info: fixtureInfo,
  teams: [cloud9, teamLiquid, flyquest],
  tendencies: [
    {
      team: { slug: "team-liquid", name: "Team Liquid" },
      series: 41,
      games: 108,
      firstGame: "2026-01-24",
      lastGame: "2026-10-30",
      tournaments: ["LCS 2026 Lock-In", "LCS 2026 Spring", "Worlds 2026 Main Event"],
      byGame: [
        {
          game: 1,
          games: 41,
          bans: [
            { championId: "Azir", count: 17, of: 41 },
            { championId: "Vi", count: 14, of: 41 },
            { championId: "Rell", count: 12, of: 41 },
          ],
          picks: [
            { role: "top", player: "Morgan", picks: [{ championId: "Rumble", count: 9, of: 41 }] },
            { role: "jungle", player: "Josedeodo", picks: [{ championId: "Vi", count: 8, of: 41 }] },
            { role: "mid", player: "Quid", picks: [{ championId: "Orianna", count: 10, of: 41 }] },
            { role: "bot", player: "Yeon", picks: [{ championId: "Varus", count: 11, of: 41 }] },
            { role: "support", player: "CoreJJ", picks: [{ championId: "Rell", count: 9, of: 41 }] },
          ],
        },
        {
          game: 5,
          games: 1,
          bans: [{ championId: "Corki", count: 1, of: 1 }],
          picks: [
            { role: "top", player: "Morgan", picks: [{ championId: "Sion", count: 1, of: 1 }] },
            { role: "jungle", player: "Josedeodo", picks: [{ championId: "Nidalee", count: 1, of: 1 }] },
            { role: "mid", player: "Quid", picks: [{ championId: "Hwei", count: 1, of: 1 }] },
            { role: "bot", player: "Yeon", picks: [{ championId: "Draven", count: 1, of: 1 }] },
            { role: "support", player: "CoreJJ", picks: [{ championId: "Braum", count: 1, of: 1 }] },
          ],
        },
      ],
    },
  ],
  forecasts: [c9VsTl, c9VsFly, tlVsC9],
  headToHead: [
    { team: "cloud9", opponent: "team-liquid", series: 6 },
    { team: "cloud9", opponent: "flyquest", series: 6 },
  ],
};
