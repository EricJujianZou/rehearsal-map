package rehearsalmap.build

import rehearsalmap.model.ChampionPoolEntry
import rehearsalmap.model.HeadToHead
import rehearsalmap.model.Player
import rehearsalmap.model.ROLES
import rehearsalmap.model.RolePool
import rehearsalmap.model.SnapshotTeam
import rehearsalmap.model.TeamRef

/** Leaguepedia page name with any "(...)" disambiguation removed: "LYON (2024 American Team)" is "LYON". */
fun displayName(page: String): String = page.replace(Regex("\\s*\\([^)]*\\)"), "").trim()

/** Display name, lower case, every run of non-alphanumerics turned into one "-": "Team Liquid" is "team-liquid". */
fun slugOf(page: String): String = displayName(page).lowercase().replace(Regex("[^a-z0-9]+"), "-").trim('-')

/** A snapshot team with its kept games in time order. */
class TeamGames(val page: String, allGames: List<Game>) {
    val ref = TeamRef(slugOf(page), displayName(page))
    val games: List<Game> = allGames.filter { it.side(page) != null }.sortedWith(GAME_ORDER)
    val series: Int get() = games.map { it.matchId }.distinct().size

    fun side(game: Game): TeamSide = game.side(page)!!

    /** Leaguepedia player page per role in the team's most recent game, ROLES order. */
    val rosterLinks: List<String> by lazy { ROLES.map { role -> side(games.last()).picks.getValue(role).link } }
}

/** Champion counts sorted by games descending, then wins descending, then champion id. */
private fun poolOf(picks: List<Pair<String, Boolean>>): List<ChampionPoolEntry> =
    picks.groupBy({ it.first }, { it.second })
        .map { (id, wins) -> ChampionPoolEntry(id, wins.size, wins.count { it }) }
        .sortedWith(compareByDescending<ChampionPoolEntry> { it.games }.thenByDescending { it.wins }
            .thenBy { it.championId })

/**
 * Roster and pools (ARCH.md Engine `build`, Roster): per role the player in that role in the team's most
 * recent game, and that player's 2026 games in that role for this team.
 */
fun buildTeam(team: TeamGames): SnapshotTeam {
    val players = mutableListOf<Player>()
    val pools = mutableListOf<RolePool>()
    ROLES.forEachIndexed { index, role ->
        val link = team.rosterLinks[index]
        val picks = team.games.map { team.side(it) }.filter { it.picks.getValue(role).link == link }
            .map { it.picks.getValue(role).championId to it.win }
        players += Player(role, displayName(link), picks.size)
        pools += RolePool(role, poolOf(picks))
    }
    return SnapshotTeam(
        team = team.ref,
        players = players,
        pools = pools,
        games = team.games.size,
        series = team.series,
        lastPlayed = team.games.last().date,
    )
}

/** Series between every ordered pair of snapshot teams, 0 included, sorted by (team, opponent). */
fun buildHeadToHead(teams: List<TeamGames>): List<HeadToHead> = teams.flatMap { a ->
    teams.filter { it !== a }.map { b ->
        HeadToHead(
            a.ref.slug,
            b.ref.slug,
            a.games.filter { it.opponentOf(a.page) == b.page }.map { it.matchId }.distinct().size
        )
    }
}.sortedWith(compareBy({ it.team }, { it.opponent }))
