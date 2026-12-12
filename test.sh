#!/usr/bin/env bash
# Runs every check from ARCH.md "Tests" in order and exits non-zero at the first failure:
#   1. TypeScript: tsc, then Vitest
#   2. Kotlin engine tests (Gradle)
#   3. Snapshot repeatability (engine build --check)
#   4. IntelliJ IDEA headless inspection (fails on any ERROR)
#   5. IntelliJ IDEA format check (dry run)
#   6. API smoke test in demo order
# Needs IDEA_HOME (IntelliJ IDEA 2026.3.1 open-source build) and, for step 4, JAVA_HOME pointing to a
# full JDK 21. Both are read from .env when the shell does not set them.
set -euo pipefail
cd "$(dirname "$0")"

env_get() { [ -f .env ] && sed -n "s/^$1=//p" .env | tail -1 || true; }
IDEA_HOME="${IDEA_HOME:-$(env_get IDEA_HOME)}"
JAVA_HOME="${JAVA_HOME:-$(env_get JAVA_HOME)}"
export JAVA_HOME

step() { printf '\n== %s\n' "$1"; }

step "1/6 TypeScript: tsc and Vitest"
[ -d node_modules ] || npm ci --silent
npx tsc --noEmit
npx vitest run --reporter=dot

step "2/6 Kotlin engine tests"
./engine/gradlew -p engine test --quiet

step "3/6 Snapshot repeatability"
if [ -f data/pro/snapshot.json ]; then
  ./engine/gradlew -p engine run --quiet --args="build --check"
else
  echo "SKIP: data/pro/snapshot.json is not built yet (engine fetch, then engine build)"
fi

if [ -z "$IDEA_HOME" ] || [ ! -x "$IDEA_HOME/bin/idea.sh" ]; then
  echo "IDEA_HOME is not set to an IntelliJ IDEA 2026.3.1 folder (bin/idea.sh). See README, Tests." >&2
  exit 1
fi
if [ -z "$JAVA_HOME" ] || [ ! -x "$JAVA_HOME/bin/javac" ]; then
  echo "JAVA_HOME must point to a full JDK 21 (with javac) for the IntelliJ IDEA Gradle import. See README, Tests." >&2
  exit 1
fi

# IntelliJ IDEA runs on a copy of the files git would commit (no .env, no node_modules), with its own
# throwaway config, system and log folders, so it never touches the working tree or the committed .idea/.
IDEA_TMP="$(mktemp -d)"
trap 'rm -rf "$IDEA_TMP"' EXIT
PROJECT="$IDEA_TMP/project"
mkdir -p "$PROJECT"
git ls-files -z --cached --others --exclude-standard \
  | tar --null --ignore-failed-read -cf - -T - 2>/dev/null \
  | tar -xf - -C "$PROJECT"

idea_props() {
  local d="$IDEA_TMP/ide-$1"
  mkdir -p "$d/config" "$d/system" "$d/log"
  printf 'idea.config.path=%s/config\nidea.system.path=%s/system\nidea.log.path=%s/log\n' "$d" "$d" "$d" > "$d/idea.properties"
  echo "$d/idea.properties"
}

step "4/6 IntelliJ IDEA inspection"
INSPECT_OUT="$IDEA_TMP/inspect"
if ! IDEA_PROPERTIES="$(idea_props inspect)" "$IDEA_HOME/bin/idea.sh" inspect "$PROJECT" \
    "$PROJECT/.idea/inspectionProfiles/RehearsalMap.xml" "$INSPECT_OUT" -v2 -format json \
    > "$IDEA_TMP/inspect.log" 2>&1 || ! grep -q '^Done\.' "$IDEA_TMP/inspect.log"; then
  tail -20 "$IDEA_TMP/inspect.log"
  echo "IntelliJ IDEA inspection did not finish" >&2
  exit 1
fi
python3 - "$INSPECT_OUT" <<'PY'
import collections, glob, json, os, sys

counts, errors = collections.Counter(), []
for path in sorted(glob.glob(os.path.join(sys.argv[1], "*.json"))):
    if os.path.basename(path).startswith("."):
        continue
    for p in json.load(open(path)).get("problems", []):
        f = p.get("file", "")
        # The inspector also reports on its own log and config files; count project files only.
        if not f.startswith("file://$PROJECT_DIR$/") or f.startswith("file://$PROJECT_DIR$/../"):
            continue
        sev = p.get("problem_class", {}).get("severity", "UNKNOWN")
        counts[sev] += 1
        if sev == "ERROR":
            errors.append(f"{f.replace('file://$PROJECT_DIR$/', '')}:{p.get('line', '?')} {p.get('description', '')}")
print("IntelliJ IDEA inspection results:", ", ".join(f"{k} {v}" for k, v in sorted(counts.items())) or "none")
for e in errors[:30]:
    print("  ERROR", e)
sys.exit(1 if errors else 0)
PY

step "5/6 IntelliJ IDEA format check"
targets=(engine/src engine/build.gradle.kts engine/settings.gradle.kts .idea)
[ -f data/pro/champions.json ] && targets+=(data/pro/champions.json)
if ! (cd "$PROJECT" && IDEA_PROPERTIES="$(idea_props format)" "$IDEA_HOME/bin/idea.sh" format -r -dry \
    -s .idea/codeStyles/Project.xml "${targets[@]}" > "$IDEA_TMP/format.log" 2>&1); then
  grep -E 'Needs reformatting|rror' "$IDEA_TMP/format.log" | sed "s|$PROJECT/||" || tail -20 "$IDEA_TMP/format.log"
  echo "Run the IntelliJ IDEA formatter (Code > Reformat File) on the files above" >&2
  exit 1
fi
grep -E 'file\(s\) are well formed' "$IDEA_TMP/format.log" || true

step "6/6 API smoke test"
stubs="$(grep -rl --include=route.ts '"x-stub": "1"' app/api || true)"
if [ -n "$stubs" ]; then
  echo "SKIP: $(echo "$stubs" | wc -l) endpoints are still scaffold stubs; this step runs once none are left:"
  echo "$stubs" | sed 's/^/  /'
else
  npm run build --silent > "$IDEA_TMP/build.log" 2>&1 || { tail -30 "$IDEA_TMP/build.log"; exit 1; }
  node tests/api-smoke.mjs
fi

printf '\nAll checks passed\n'
