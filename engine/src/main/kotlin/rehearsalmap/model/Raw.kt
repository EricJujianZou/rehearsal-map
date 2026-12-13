package rehearsalmap.model

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import java.io.File

const val RAW_DIR = "data/pro/raw"
const val MANIFEST_FILE = "manifest.json"
const val DDRAGON_FILE = "ddragon-champion.json"

/** Raw file name prefixes, one file per page of 500 rows: `<prefix>-<n>.json`, n from 1. */
const val CLOUD9_GAMES_PREFIX = "cloud9-games"
const val GAMES_PREFIX = "scoreboard-games"
const val PLAYERS_PREFIX = "scoreboard-players"

/** One Cargo query as run by `fetch`, recorded in the manifest. */
@Serializable
data class QueryRecord(
    val name: String,
    val tables: String,
    val fields: String,
    val where: String,
    val orderBy: String,
    val files: List<String>,
    val rows: Int,
)

@Serializable
data class DataDragonRecord(
    val version: String,
    val championFile: String,
    val champions: Int,
    val icons: Int,
)

/** data/pro/raw/manifest.json. [fetchedAt] becomes SnapshotInfo.fetchedAt, so builds repeat byte for byte. */
@Serializable
data class Manifest(
    val fetchedAt: String,
    val api: String,
    val userAgent: String,
    val focusTeam: String,
    val since: String,
    val ddragonVersion: String,
    val teams: List<String>,
    val queries: List<QueryRecord>,
    val ddragon: DataDragonRecord,
)

/** One ScoreboardGames row. Field names in the Cargo response have spaces ("DateTime UTC"). */
data class RawGame(
    val gameId: String,
    val matchId: String,
    val tournament: String,
    val team1: String,
    val team2: String,
    val winner: String,
    val dateTimeUtc: String,
    val gameInMatch: String,
    val patch: String,
    val team1Bans: String,
    val team2Bans: String,
)

/** One ScoreboardPlayers row. */
data class RawPlayer(
    val gameId: String,
    val link: String,
    val team: String,
    val role: String,
    val champion: String,
    val playerWin: String,
)

data class DdChampion(val id: String, val name: String)

/** Everything `build` reads from data/pro/raw. */
data class RawData(
    val manifest: Manifest,
    val cloud9Games: List<RawGame>,
    val games: List<RawGame>,
    val players: List<RawPlayer>,
    val ddragon: List<DdChampion>,
)

/** Rows of one Cargo response body: the `title` object of every `cargoquery` entry. */
fun cargoRows(body: String): List<JsonObject> =
    JSON.parseToJsonElement(body).jsonObject["cargoquery"]?.jsonArray?.map { it.jsonObject["title"]!!.jsonObject }
        ?: error("not a cargoquery response")

private fun JsonObject.text(vararg names: String): String {
    for (name in names) {
        val value = this[name] ?: continue
        return value.jsonPrimitive.content
    }
    return ""
}

fun rawGame(row: JsonObject) = RawGame(
    gameId = row.text("GameId"),
    matchId = row.text("MatchId"),
    tournament = row.text("Tournament"),
    team1 = row.text("Team1"),
    team2 = row.text("Team2"),
    winner = row.text("Winner"),
    dateTimeUtc = row.text("DateTime UTC", "DateTime_UTC"),
    gameInMatch = row.text("N GameInMatch", "N_GameInMatch"),
    patch = row.text("Patch"),
    team1Bans = row.text("Team1Bans"),
    team2Bans = row.text("Team2Bans"),
)

fun rawPlayer(row: JsonObject) = RawPlayer(
    gameId = row.text("GameId"),
    link = row.text("Link"),
    team = row.text("Team"),
    role = row.text("Role"),
    champion = row.text("Champion"),
    playerWin = row.text("PlayerWin"),
)

/** Page files `<prefix>-<n>.json` in page order. */
fun pageFiles(dir: File, prefix: String): List<File> {
    val pattern = Regex("^${Regex.escape(prefix)}-(\\d+)\\.json$")
    return (dir.listFiles() ?: emptyArray())
        .mapNotNull { file -> pattern.find(file.name)?.let { it.groupValues[1].toInt() to file } }
        .sortedBy { it.first }
        .map { it.second }
}

fun loadRaw(dir: File = File(RAW_DIR)): RawData {
    val manifest = JSON.decodeFromString<Manifest>(File(dir, MANIFEST_FILE).readText())
    fun <T> pages(prefix: String, map: (JsonObject) -> T): List<T> =
        pageFiles(dir, prefix).flatMap { file -> cargoRows(file.readText()).map(map) }

    val ddragonData = JSON.parseToJsonElement(File(dir, DDRAGON_FILE).readText()).jsonObject["data"]!!.jsonObject
    val ddragon = ddragonData.values.map {
        val champion = it.jsonObject
        DdChampion(champion["id"]!!.jsonPrimitive.content, champion["name"]!!.jsonPrimitive.content)
    }.sortedBy { it.id }
    return RawData(
        manifest = manifest,
        cloud9Games = pages(CLOUD9_GAMES_PREFIX, ::rawGame),
        games = pages(GAMES_PREFIX, ::rawGame),
        players = pages(PLAYERS_PREFIX, ::rawPlayer),
        ddragon = ddragon,
    )
}
