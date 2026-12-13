package rehearsalmap.model

import kotlinx.serialization.Serializable

// Serializable classes that match the engine output types in lib/types.ts (ARCH.md "Engine output files").
// Field order here is the field order in the JSON files, so keep it stable.

val ROLES = listOf("top", "jungle", "mid", "bot", "support")

@Serializable
data class Champion(
    val id: String,
    val name: String,
    val icon: String?,
    val aliases: List<String>,
)

@Serializable
data class ChampionsFile(
    val ddragonVersion: String,
    val champions: List<Champion>,
)

@Serializable
data class TeamRef(
    val slug: String,
    val name: String,
)

@Serializable
data class Player(
    val role: String,
    val name: String,
    val games: Int,
)

@Serializable
data class SnapshotInfo(
    val fetchedAt: String,
    val firstGame: String,
    val lastGame: String,
    val latestPatch: String,
    val ddragonVersion: String,
    val games: Int,
    val source: String,
    val sourceUrl: String,
    val license: String,
    val licenseUrl: String,
)

@Serializable
data class ChampionPoolEntry(
    val championId: String,
    val games: Int,
    val wins: Int,
)

@Serializable
data class RolePool(
    val role: String,
    val champions: List<ChampionPoolEntry>,
)

@Serializable
data class SnapshotTeam(
    val team: TeamRef,
    val players: List<Player>,
    val pools: List<RolePool>,
    val games: Int,
    val series: Int,
    val lastPlayed: String,
)

@Serializable
data class Rate(
    val championId: String,
    val count: Int,
    val of: Int,
)

@Serializable
data class RolePicks(
    val role: String,
    val player: String,
    val picks: List<Rate>,
)

@Serializable
data class GameTendency(
    val game: Int,
    val games: Int,
    val bans: List<Rate>,
    val picks: List<RolePicks>,
)

@Serializable
data class TeamTendencies(
    val team: TeamRef,
    val series: Int,
    val games: Int,
    val firstGame: String,
    val lastGame: String,
    val tournaments: List<String>,
    val byGame: List<GameTendency>,
)

@Serializable
data class ForecastChampion(
    val championId: String,
    val p: Double,
)

@Serializable
data class ForecastGame(
    val game: Int,
    val champions: List<ForecastChampion>,
)

@Serializable
data class ForecastRole(
    val role: String,
    val games: List<ForecastGame>,
)

@Serializable
data class SnapshotForecast(
    val team: String,
    val opponent: String,
    val simulations: Int,
    val seed: Long,
    val roles: List<ForecastRole>,
)

@Serializable
data class HeadToHead(
    val team: String,
    val opponent: String,
    val series: Int,
)

@Serializable
data class Snapshot(
    val info: SnapshotInfo,
    val teams: List<SnapshotTeam>,
    val tendencies: List<TeamTendencies>,
    val forecasts: List<SnapshotForecast>,
    val headToHead: List<HeadToHead>,
)
