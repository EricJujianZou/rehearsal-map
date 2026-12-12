package rehearsalmap.build

import rehearsalmap.model.GameTendency
import rehearsalmap.model.ROLES
import rehearsalmap.model.Rate
import rehearsalmap.model.RolePicks
import rehearsalmap.model.TeamTendencies

const val TOP_BANS = 6
const val TOP_PICKS = 3

/** Top [limit] champions by count, ties broken by champion id. */
private fun topRates(ids: List<String>, of: Int, limit: Int): List<Rate> =
    ids.groupingBy { it }.eachCount().entries
        .sortedWith(compareByDescending<Map.Entry<String, Int>> { it.value }.thenBy { it.key })
        .take(limit)
        .map { Rate(it.key, it.value, of) }

/** The player who played [role] most in [games]; ties go to the one who played it last, then by name. */
private fun mainPlayer(team: TeamGames, games: List<Game>, role: String): String {
    val links = games.map { team.side(it).picks.getValue(role).link }
    val lastIndex = links.withIndex().associate { it.value to it.index }
    val link = links.groupingBy { it }.eachCount().entries
        .sortedWith(
            compareByDescending<Map.Entry<String, Int>> { it.value }
                .thenByDescending { lastIndex.getValue(it.key) }
                .thenBy { it.key },
        )
        .first().key
    return displayName(link)
}

/**
 * Bans and picks by game number of a series (ARCH.md Engine `build`, Tendencies): per game number, the
 * top 6 bans from the team's own side and the top 3 picks per role, each out of the games with that number.
 */
fun buildTendencies(team: TeamGames): TeamTendencies {
    val byGame = (1..5).mapNotNull { number ->
        val games = team.games.filter { it.gameNumber == number }
        if (games.isEmpty()) return@mapNotNull null
        GameTendency(
            game = number,
            games = games.size,
            bans = topRates(games.flatMap { team.side(it).bans }, games.size, TOP_BANS),
            picks = ROLES.map { role ->
                RolePicks(
                    role = role,
                    player = mainPlayer(team, games, role),
                    picks = topRates(
                        games.map { team.side(it).picks.getValue(role).championId },
                        games.size,
                        TOP_PICKS
                    ),
                )
            },
        )
    }
    val firstByTournament = team.games.groupBy { it.tournament }.mapValues { (_, games) -> games.first().dateTime }
    return TeamTendencies(
        team = team.ref,
        series = team.series,
        games = team.games.size,
        firstGame = team.games.first().date,
        lastGame = team.games.last().date,
        tournaments = firstByTournament.entries.sortedWith(compareBy({ it.value }, { it.key })).map { it.key },
        byGame = byGame,
    )
}
