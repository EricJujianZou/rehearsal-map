// Hand-written ChampionsFile fixture. Aliases follow the engine rule: normalized id, normalized name,
// every word of the name with 4 letters or more, plus the hand-kept nicknames from aliases.txt.
import type { Champion, ChampionsFile } from "@/lib/types";

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

function champ(id: string, name: string, nicknames: string[] = []): Champion {
  const words = name.split(/[^A-Za-z]+/).filter((w) => w.length >= 4).map(norm);
  const aliases = [...new Set([norm(id), norm(name), ...words, ...nicknames])];
  return { id, name, icon: `/champions/${id}.png`, aliases };
}

export const fixtureChampions: ChampionsFile = {
  ddragonVersion: "16.24.1",
  champions: [
    champ("Aatrox", "Aatrox"),
    champ("Ahri", "Ahri"),
    champ("Alistar", "Alistar"),
    champ("Azir", "Azir"),
    champ("Braum", "Braum"),
    champ("Corki", "Corki"),
    champ("Draven", "Draven"),
    champ("Ezreal", "Ezreal", ["ez"]),
    champ("Gnar", "Gnar"),
    champ("Hwei", "Hwei"),
    champ("JarvanIV", "Jarvan IV", ["j4"]),
    champ("Jayce", "Jayce"),
    champ("Jinx", "Jinx"),
    champ("Kaisa", "Kai'Sa", ["kaisa"]),
    champ("Kassadin", "Kassadin"),
    champ("KSante", "K'Sante", ["ksante"]),
    champ("LeeSin", "Lee Sin", ["lee"]),
    champ("Leona", "Leona"),
    champ("MissFortune", "Miss Fortune", ["mf"]),
    champ("Nautilus", "Nautilus", ["naut"]),
    champ("Nidalee", "Nidalee"),
    champ("Orianna", "Orianna", ["ori"]),
    champ("Ornn", "Ornn"),
    champ("Poppy", "Poppy"),
    champ("Rell", "Rell"),
    champ("Renekton", "Renekton"),
    champ("Rumble", "Rumble"),
    champ("Sejuani", "Sejuani"),
    champ("Sion", "Sion"),
    champ("Skarner", "Skarner"),
    champ("Syndra", "Syndra"),
    champ("Taliyah", "Taliyah"),
    champ("Thresh", "Thresh"),
    champ("TwistedFate", "Twisted Fate", ["tf"]),
    champ("Varus", "Varus"),
    champ("Vi", "Vi"),
    champ("Viego", "Viego"),
    champ("XinZhao", "Xin Zhao", ["xin"]),
  ],
};
