# Rehearsal Map

Rehearsal Map reads a team's scrim sheet as it is, shows which champions a Fearless series against the next opponent will likely force on each player that the team never played in scrims, and plans the scrim blocks left before match day so those picks get played first.

Live site: https://cloud9.ericzou.dev

## Run

Needs Node.js 22.

```
cp .env.example .env    # fill in the values you need; the site itself needs none
PORT=3000 ./run.sh
```

`run.sh` installs the packages, builds the site and starts it on `$PORT` (bound to `127.0.0.1`, or `$HOST`). The site serves the committed data snapshot in `data/pro/`, so it makes no network call and needs no key at runtime. The first start creates the SQLite database `data/app.db`.

For local development: `npm run dev`.

## Data refresh

The data engine in `engine/` is a Kotlin command line program built with Gradle. It runs by hand, never at runtime:

```
./engine/gradlew -p engine run --args="fetch"    # Leaguepedia and Data Dragon responses into data/pro/raw/
./engine/gradlew -p engine run --args="build"    # data/pro/snapshot.json and data/pro/champions.json
./engine/gradlew -p engine run --args="sample"   # data/sample/sample-scrims.tsv
```

Then commit `data/` and `public/champions/`.

## Tests

```
./test.sh
```

It runs, in order: TypeScript type check and Vitest, the Kotlin engine tests, the snapshot repeatability check, an IntelliJ IDEA headless inspection, an IntelliJ IDEA format check, and an API smoke test in demo order.

The two IntelliJ IDEA steps need:

- `IDEA_HOME`: the unpacked IntelliJ IDEA 2026.3.1 open-source build from https://github.com/JetBrains/intellij-community/releases/tag/idea%2F2026.3.1 (no account needed).
- `JAVA_HOME`: a full JDK 21 (with `javac`), used by IntelliJ IDEA to import the Gradle project.

Set both in the shell or in `.env`. The IntelliJ IDEA project files in `.idea/` are committed: the Gradle link to `engine/`, the `RehearsalMap` inspection profile, the code style, and the run configurations Engine fetch, Engine build and Engine sample.

The demo story browser test is in `e2e/` and runs against the deployed site:

```
cd e2e && npm install --no-audit --no-fund && npx playwright test
```

## How it was built

This project was built with the help of AI coding tools (Claude Code by Anthropic). Every line was reviewed and run by the author.

## License

The code is MIT licensed, see `LICENSE`.

Match data in `data/pro/` comes from Leaguepedia (https://lol.fandom.com) and is licensed under CC BY-SA 3.0, see `data/pro/LICENSE-DATA.md`.

Champion icons in `public/champions/` belong to Riot Games and are used under Riot's developer policies.

Rehearsal Map isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
