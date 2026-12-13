package rehearsalmap.leaguepedia

import kotlinx.serialization.json.encodeToJsonElement
import rehearsalmap.ddragon.DataDragon
import rehearsalmap.model.CLOUD9_GAMES_PREFIX
import rehearsalmap.model.DDRAGON_FILE
import rehearsalmap.model.DataDragonRecord
import rehearsalmap.model.GAMES_PREFIX
import rehearsalmap.model.JSON
import rehearsalmap.model.MANIFEST_FILE
import rehearsalmap.model.Manifest
import rehearsalmap.model.PLAYERS_PREFIX
import rehearsalmap.model.QueryRecord
import rehearsalmap.model.RAW_DIR
import rehearsalmap.model.cargoRows
import rehearsalmap.model.jsonText
import rehearsalmap.model.pageFiles
import rehearsalmap.model.rawGame
import java.io.File
import java.time.Instant
import java.time.temporal.ChronoUnit

const val FOCUS_TEAM = "Cloud9"
const val SINCE = "2026-01-01"
const val PAGE_SIZE = 500
const val ICON_DIR = "public/champions"

private const val GAME_FIELDS =
    "GameId,MatchId,Tournament,Team1,Team2,Winner,DateTime_UTC,N_GameInMatch,Patch,Team1Bans,Team2Bans"
private const val PLAYER_FIELDS = "GameId,Link,Team,Role,Champion,PlayerWin"

/** Cargo string literal: single quotes, with any quote or backslash escaped. */
private fun quote(value: String) = "'" + value.replace("\\", "\\\\").replace("'", "\\'") + "'"

/**
 * `fetch` (ARCH.md Engine commands 1): the three Cargo queries, then Data Dragon, then the manifest.
 * Writes data/pro/raw/ and the icons in public/champions/. Needs the network; run by hand.
 */
class Fetch(
    private val rawDir: File = File(RAW_DIR),
    private val iconDir: File = File(ICON_DIR),
    private val cargo: CargoClient = CargoClient(),
    private val ddragon: DataDragon = DataDragon(),
    private val log: (String) -> Unit = { System.err.println(it) },
) {
    fun run() {
        rawDir.mkdirs()
        iconDir.mkdirs()
        val fetchedAt = Instant.now().truncatedTo(ChronoUnit.SECONDS).toString()
        listOf(CLOUD9_GAMES_PREFIX, GAMES_PREFIX, PLAYERS_PREFIX).forEach { prefix ->
            pageFiles(rawDir, prefix).forEach { it.delete() }
        }

        log("Query 1: $FOCUS_TEAM games since $SINCE")
        val q1 = pagedQuery(
            name = "Query 1: $FOCUS_TEAM games",
            prefix = CLOUD9_GAMES_PREFIX,
            tables = "ScoreboardGames",
            fields = GAME_FIELDS,
            where = "(Team1=${quote(FOCUS_TEAM)} OR Team2=${quote(FOCUS_TEAM)}) AND DateTime_UTC>=${quote(SINCE)}",
            orderBy = "ScoreboardGames.GameId",
        )
        val teams =
            (q1.bodies.flatMap { cargoRows(it) }.map(::rawGame).flatMap { listOf(it.team1, it.team2) } + FOCUS_TEAM)
                .filter { it.isNotBlank() }
                .distinct()
                .sorted()
        log("  snapshot teams (${teams.size}): ${teams.joinToString(", ")}")
        val teamList = teams.joinToString(",") { quote(it) }

        log("Query 2: games of every snapshot team")
        val q2 = pagedQuery(
            name = "Query 2: games of every snapshot team",
            prefix = GAMES_PREFIX,
            tables = "ScoreboardGames",
            fields = GAME_FIELDS,
            where = "(Team1 IN ($teamList) OR Team2 IN ($teamList)) AND DateTime_UTC>=${quote(SINCE)}",
            orderBy = "ScoreboardGames.GameId",
        )

        // Both sides of every Query 2 game, including opponents outside the snapshot, so that
        // `build` can require 10 player rows per game. TeamVs is the other side's team.
        log("Query 3: player rows of the same games")
        val q3 = pagedQuery(
            name = "Query 3: player rows of the same games",
            prefix = PLAYERS_PREFIX,
            tables = "ScoreboardPlayers",
            fields = PLAYER_FIELDS,
            where = "(Team IN ($teamList) OR TeamVs IN ($teamList)) AND DateTime_UTC>=${quote(SINCE)}",
            orderBy = "ScoreboardPlayers.UniqueLine",
        )

        log("Data Dragon")
        val version = ddragon.latestVersion()
        val championJson = ddragon.championJson(version)
        File(rawDir, DDRAGON_FILE).writeText(championJson)
        val ids = ddragon.championIds(championJson)
        iconDir.listFiles { f -> f.name.endsWith(".png") }?.forEach { it.delete() }
        ids.forEach { id -> ddragon.downloadIcon(version, id, File(iconDir, "$id.png")) }
        log("  version $version, ${ids.size} champions and icons")

        val manifest = Manifest(
            fetchedAt = fetchedAt,
            api = CARGO_API,
            userAgent = USER_AGENT,
            focusTeam = FOCUS_TEAM,
            since = SINCE,
            ddragonVersion = version,
            teams = teams,
            queries = listOf(q1.record, q2.record, q3.record),
            ddragon = DataDragonRecord(version, DDRAGON_FILE, ids.size, ids.size),
        )
        File(rawDir, MANIFEST_FILE).writeText(jsonText(JSON.encodeToJsonElement(manifest)))
        log("Wrote ${rawDir.path}/$MANIFEST_FILE (fetched at $fetchedAt)")
    }

    private class Paged(val record: QueryRecord, val bodies: List<String>)

    private fun pagedQuery(
        name: String,
        prefix: String,
        tables: String,
        fields: String,
        where: String,
        orderBy: String
    ): Paged {
        val bodies = mutableListOf<String>()
        val files = mutableListOf<String>()
        var rows = 0
        while (true) {
            val body = cargo.query(
                linkedMapOf(
                    "tables" to tables,
                    "fields" to fields,
                    "where" to where,
                    "order_by" to orderBy,
                    "limit" to PAGE_SIZE.toString(),
                    "offset" to rows.toString(),
                ),
            )
            val count = cargoRows(body).size
            val file = "$prefix-${bodies.size + 1}.json"
            File(rawDir, file).writeText(body)
            bodies += body
            files += file
            rows += count
            log("  $file: $count rows")
            if (count < PAGE_SIZE) break
        }
        return Paged(QueryRecord(name, tables, fields, where, orderBy, files, rows), bodies)
    }
}
