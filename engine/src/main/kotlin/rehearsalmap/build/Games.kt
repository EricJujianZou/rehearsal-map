package rehearsalmap.build

import rehearsalmap.model.ROLES
import rehearsalmap.model.RawGame
import rehearsalmap.model.RawPlayer

/** One player's pick in a game. [link] is the Leaguepedia player page, which tells apart players with one name. */
data class Pick(val link: String, val championId: String)

/** One team's side of a game. [picks] is keyed by role. */
data class TeamSide(val team: String, val bans: List<String>, val picks: Map<String, Pick>, val win: Boolean)

/** A game kept by `build`: 10 player rows, both ban lists, game number 1 to 5. */
data class Game(
    val gameId: String,
    val matchId: String,
    val tournament: String,
    /** "2026-03-08 19:11:00" (UTC); sorts in time order. */
    val dateTime: String,
    val gameNumber: Int,
    val patch: String,
    val sides: List<TeamSide>,
) {
    val date: String get() = dateTime.take(10)

    fun side(team: String): TeamSide? = sides.firstOrNull { it.team == team }

    fun opponentOf(team: String): String? = sides.firstOrNull { it.team != team }?.team
}

/** Time order, then GameId, so every sort of games is stable. */
val GAME_ORDER: Comparator<Game> = compareBy<Game>({ it.dateTime }, { it.gameId })

private val ROLE_NAMES =
    mapOf("top" to "top", "jungle" to "jungle", "mid" to "mid", "bot" to "bot", "adc" to "bot", "support" to "support")

fun roleOf(leaguepediaRole: String): String? = ROLE_NAMES[leaguepediaRole.trim().lowercase()]

/** Ban names of one side; "None" marks a missed ban in Leaguepedia. */
fun banNames(field: String): List<String> =
    field.split(',').map { it.trim() }.filter { it.isNotEmpty() && !it.equals("None", ignoreCase = true) }

/** Both sides' ban names of a raw game. */
fun banNamesOf(game: RawGame): List<String> = banNames(game.team1Bans) + banNames(game.team2Bans)

/** Games kept and the count dropped per reason, for the build log. */
data class GameSet(val games: List<Game>, val dropped: Map<String, Int>)

/**
 * Joins ScoreboardGames and ScoreboardPlayers rows (ARCH.md Engine `build`, Series). A game is dropped
 * when it has fewer than 10 player rows, a side with no bans, a side without exactly one player per
 * role, or a game number outside 1 to 5.
 */
fun buildGames(rawGames: List<RawGame>, rawPlayers: List<RawPlayer>, championId: (String) -> String): GameSet {
    val playersByGame = rawPlayers.groupBy { it.gameId }
    val dropped = sortedMapOf<String, Int>()
    fun drop(reason: String) {
        dropped.merge(reason, 1, Int::plus)
    }

    val games = mutableListOf<Game>()
    for (raw in rawGames.distinctBy { it.gameId }.sortedBy { it.gameId }) {
        val rows = playersByGame[raw.gameId].orEmpty()
        if (rows.size < 10) {
            drop("fewer than 10 player rows")
            continue
        }
        val bans = listOf(banNames(raw.team1Bans), banNames(raw.team2Bans))
        if (bans.any { it.isEmpty() }) {
            drop("missing bans")
            continue
        }
        val gameNumber = raw.gameInMatch.trim().toIntOrNull()
        if (gameNumber == null || gameNumber !in 1..5) {
            drop("game number outside 1 to 5")
            continue
        }
        val sides = listOf(raw.team1, raw.team2).mapIndexed { index, team ->
            val teamRows = rows.filter { it.team == team }
            val byRole = teamRows.groupBy { roleOf(it.role) }
            if (teamRows.size != 5 || ROLES.any { byRole[it]?.size != 1 }) return@mapIndexed null
            val won = teamRows.first().playerWin.equals("Yes", ignoreCase = true) ||
                    (teamRows.first().playerWin.isBlank() && raw.winner.trim() == "${index + 1}")
            TeamSide(
                team = team,
                bans = bans[index].map(championId),
                picks = ROLES.associateWith { role ->
                    byRole.getValue(role).single().let { Pick(it.link, championId(it.champion)) }
                },
                win = won,
            )
        }
        if (sides.any { it == null }) {
            drop("a side without one player per role")
            continue
        }
        games += Game(
            gameId = raw.gameId,
            matchId = raw.matchId,
            tournament = raw.tournament,
            dateTime = raw.dateTimeUtc,
            gameNumber = gameNumber,
            patch = raw.patch,
            sides = sides.filterNotNull(),
        )
    }
    return GameSet(games.sortedWith(GAME_ORDER), dropped)
}
