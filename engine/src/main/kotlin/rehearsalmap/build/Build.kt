package rehearsalmap.build

import kotlinx.serialization.json.encodeToJsonElement
import rehearsalmap.forecast.BASE_SEED
import rehearsalmap.forecast.DraftModel
import rehearsalmap.forecast.SERIES_GAMES
import rehearsalmap.forecast.SIMULATIONS
import rehearsalmap.forecast.SeriesSimulator
import rehearsalmap.forecast.WeightTable
import rehearsalmap.forecast.toForecast
import rehearsalmap.leaguepedia.FOCUS_TEAM
import rehearsalmap.model.ChampionsFile
import rehearsalmap.model.JSON
import rehearsalmap.model.ROLES
import rehearsalmap.model.RawData
import rehearsalmap.model.Snapshot
import rehearsalmap.model.SnapshotForecast
import rehearsalmap.model.SnapshotInfo
import rehearsalmap.model.SnapshotTeam
import rehearsalmap.model.jsonText
import rehearsalmap.model.loadRaw
import java.io.File
import java.nio.file.Files

const val PRO_DIR = "data/pro"
const val SNAPSHOT_FILE = "snapshot.json"
const val CHAMPIONS_FILE = "champions.json"

/** Forecast pairs: team A with at least this many games ... */
const val MIN_TEAM_GAMES = 20

/** ... against an opponent B with at least this many games. */
const val MIN_OPPONENT_GAMES = 10

/** A ban table for a game number falls back to all games when that number has fewer games than this. */
const val MIN_GAMES_FOR_GAME_NUMBER_BANS = 5

/** The text of both output files. */
class BuildOutput(val snapshot: String, val champions: String)

/** Ban weights for a team: per game number, its own bans in games with that number, or in all its games when there are fewer than 5. */
fun banTables(team: TeamGames, championIndex: Map<String, Int>): List<WeightTable> = (1..SERIES_GAMES).map { number ->
    val withNumber = team.games.filter { it.gameNumber == number }
    val games = if (withNumber.size < MIN_GAMES_FOR_GAME_NUMBER_BANS) team.games else withNumber
    WeightTable.of(
        games.flatMap { team.side(it).bans }.groupingBy { championIndex.getValue(it) }.eachCount()
            .mapValues { it.value.toDouble() },
    )
}

/**
 * Share of all snapshot games in which each champion was played in each role, ROLES order. A champion
 * is in a game at most once, so the share is between 0 and 1.
 */
fun roleShares(games: List<Game>, championIndex: Map<String, Int>): List<Map<Int, Double>> = ROLES.map { role ->
    games.flatMap { game -> game.sides.map { it.picks.getValue(role).championId } }
        .groupingBy { championIndex.getValue(it) }.eachCount()
        .mapValues { it.value.toDouble() / games.size }
}

/** Pick weights per role: the roster player's games on the champion + 2 x the champion's share in that role. */
fun pickTables(team: SnapshotTeam, shares: List<Map<Int, Double>>, championIndex: Map<String, Int>): List<WeightTable> =
    ROLES.mapIndexed { index, role ->
        val weights = shares[index].mapValues { 2.0 * it.value }.toMutableMap()
        team.pools.single { it.role == role }.champions.forEach { entry ->
            weights.merge(championIndex.getValue(entry.championId), entry.games.toDouble(), Double::plus)
        }
        WeightTable.of(weights)
    }

/** Every champion name in the raw data: bans in both game queries and picks in the player rows. */
fun rawChampionNames(raw: RawData): Set<String> =
    ((raw.cloud9Games + raw.games).flatMap { banNamesOf(it) } + raw.players.map { it.champion.trim() })
        .filter { it.isNotEmpty() }
        .toSortedSet()

/** Patch with the highest (major, minor), compared as numbers. */
fun latestPatch(patches: Collection<String>): String = patches.filter { it.isNotBlank() }.maxWithOrNull(
    compareBy<String>(
        { it.substringBefore('.').toIntOrNull() ?: 0 },
        { it.substringAfter('.', "").toIntOrNull() ?: 0 },
        { it }),
) ?: ""

/** `build` (ARCH.md Engine commands 2): deterministic, offline, from data/pro/raw only. */
fun buildOutputs(raw: RawData, hand: List<HandAlias>, log: (String) -> Unit = { System.err.println(it) }): BuildOutput {
    val table = buildChampions(raw.ddragon, rawChampionNames(raw), hand)
    val championIds = table.champions.map { it.id }
    val championIndex = championIds.withIndex().associate { it.value to it.index }
    log("Champions: ${table.champions.size} (${table.champions.count { it.icon == null }} without a Data Dragon icon)")

    val gameSet = buildGames(raw.games, raw.players, table::idOf)
    val games = gameSet.games
    require(games.isNotEmpty()) { "no games left after the checks" }
    log("Games: ${raw.games.distinctBy { it.gameId }.size} fetched, ${games.size} kept")
    gameSet.dropped.forEach { (reason, count) -> log("  dropped $count: $reason") }

    val teamPages =
        (raw.cloud9Games.flatMap { listOf(it.team1, it.team2) } + FOCUS_TEAM).filter { it.isNotBlank() }.distinct()
    val allTeams = teamPages.map { TeamGames(it, games) }
    allTeams.filter { it.games.isEmpty() }.forEach { log("  team ${it.page} has no kept games, left out") }
    val teams = allTeams.filter { it.games.isNotEmpty() }.sortedBy { it.ref.slug }
    val snapshotTeams = teams.map(::buildTeam)
    log("Teams: ${teams.size}")

    val shares = roleShares(games, championIndex)
    val models = teams.indices.map { i ->
        DraftModel(
            banTables(teams[i], championIndex),
            pickTables(snapshotTeams[i], shares, championIndex)
        )
    }
    val pairs = teams.indices.flatMap { a -> teams.indices.map { b -> a to b } }
        .filter {
            it.first != it.second &&
                    teams[it.first].games.size >= MIN_TEAM_GAMES &&
                    teams[it.second].games.size >= MIN_OPPONENT_GAMES
        }
    val started = System.nanoTime()
    val forecasts: List<SnapshotForecast> = pairs.indices.toList().parallelStream().map { index ->
        val a = pairs[index].first
        val b = pairs[index].second
        val seed = BASE_SEED + index
        val counts = SeriesSimulator(championIds.size, models[a], models[b]).counts(SIMULATIONS, seed)
        toForecast(teams[a].ref.slug, teams[b].ref.slug, seed, SIMULATIONS, counts, championIds)
    }.toList()
    log("Forecasts: ${forecasts.size} pairs x $SIMULATIONS series in ${(System.nanoTime() - started) / 1_000_000} ms")

    val info = SnapshotInfo(
        fetchedAt = raw.manifest.fetchedAt,
        firstGame = games.first().date,
        lastGame = games.last().date,
        latestPatch = latestPatch(games.map { it.patch }),
        ddragonVersion = raw.manifest.ddragonVersion,
        games = games.size,
        source = "Leaguepedia",
        sourceUrl = "https://lol.fandom.com",
        license = "CC BY-SA 3.0",
        licenseUrl = "https://www.fandom.com/licensing",
    )
    val snapshot = Snapshot(
        info = info,
        teams = snapshotTeams,
        tendencies = teams.map(::buildTendencies),
        forecasts = forecasts,
        headToHead = buildHeadToHead(teams),
    )
    val champions = ChampionsFile(raw.manifest.ddragonVersion, table.champions)
    return BuildOutput(
        snapshot = jsonText(JSON.encodeToJsonElement(snapshot), expandDepth = 2),
        champions = jsonText(JSON.encodeToJsonElement(champions)),
    )
}

/** `build` writes data/pro/snapshot.json and champions.json; `build --check` writes to a temp folder and compares bytes. */
fun runBuild(check: Boolean, log: (String) -> Unit = { System.err.println(it) }): Int {
    val started = System.nanoTime()
    val output = buildOutputs(loadRaw(), loadAliases(), log)
    val proDir = File(PRO_DIR)
    val outDir = if (check) Files.createTempDirectory("rehearsal-map-build").toFile() else proDir
    try {
        File(outDir, SNAPSHOT_FILE).writeText(output.snapshot)
        File(outDir, CHAMPIONS_FILE).writeText(output.champions)
        val seconds = (System.nanoTime() - started) / 1_000_000_000.0
        if (!check) {
            log("Wrote ${proDir.path}/$SNAPSHOT_FILE and ${proDir.path}/$CHAMPIONS_FILE in ${"%.1f".format(seconds)} s")
            return 0
        }
        val different = listOf(SNAPSHOT_FILE, CHAMPIONS_FILE).filter { name ->
            val committed = File(proDir, name)
            !committed.exists() || !committed.readBytes().contentEquals(File(outDir, name).readBytes())
        }
        if (different.isEmpty()) {
            log("build --check: $SNAPSHOT_FILE and $CHAMPIONS_FILE are identical (${"%.1f".format(seconds)} s)")
            return 0
        }
        log("build --check: ${different.joinToString(" and ")} differ from a fresh build; run the engine build and commit")
        return 1
    } finally {
        if (check) outDir.deleteRecursively()
    }
}
