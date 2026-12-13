package rehearsalmap

import rehearsalmap.build.Game
import rehearsalmap.build.Pick
import rehearsalmap.build.TeamGames
import rehearsalmap.build.TeamSide
import rehearsalmap.build.buildHeadToHead
import rehearsalmap.build.buildTeam
import rehearsalmap.build.buildTendencies
import rehearsalmap.build.slugOf
import rehearsalmap.model.ROLES
import rehearsalmap.model.Rate
import kotlin.test.Test
import kotlin.test.assertEquals

/** Builds one fixture game: `alpha` is the Alpha side with 5 bans and 5 picks in ROLES order. */
private fun game(
    id: String,
    match: String,
    dateTime: String,
    number: Int,
    opponent: String,
    alphaBans: List<String>,
    alphaPicks: List<String>,
    alphaTop: String = "OldTop (Some Name)",
    alphaWin: Boolean = true,
    tournament: String = "Cup Spring",
): Game {
    val alphaLinks = listOf(alphaTop, "Jg", "Mid", "Adc", "Sup")
    val alpha = TeamSide(
        team = "Alpha",
        bans = alphaBans,
        picks = ROLES.indices.associate { ROLES[it] to Pick(alphaLinks[it], alphaPicks[it]) },
        win = alphaWin,
    )
    val other = TeamSide(
        team = opponent,
        bans = listOf("X1", "X2", "X3", "X4", "X5"),
        picks = ROLES.indices.associate { ROLES[it] to Pick("$opponent ${ROLES[it]}", "O${it + 1}") },
        win = !alphaWin,
    )
    return Game(id, match, tournament, dateTime, number, "26.01", listOf(alpha, other))
}

class TendenciesTest {
    // 6 games: a bo3 against Beta, a bo2 against Gamma (game 2 in a later tournament), and one game 1
    // against Beta where a new top laner plays.
    private val games = listOf(
        game(
            "m1g1",
            "m1",
            "2026-01-10 10:00:00",
            1,
            "Beta",
            listOf("Azir", "Vi", "Rell", "Ahri", "Sylas"),
            listOf("Rumble", "Vi2", "Orianna", "Varus", "Rell2")
        ),
        game(
            "m1g2",
            "m1",
            "2026-01-10 11:00:00",
            2,
            "Beta",
            listOf("Azir", "Corki", "Rell", "Ahri", "Jayce"),
            listOf("Gnar", "Sejuani", "Orianna", "Kaisa", "Nautilus"),
            alphaWin = false
        ),
        game(
            "m1g3",
            "m1",
            "2026-01-10 12:00:00",
            3,
            "Beta",
            listOf("Azir", "Corki", "Poppy", "Ahri", "Jayce"),
            listOf("Sion", "Nidalee", "Hwei", "Draven", "Braum")
        ),
        game(
            "m2g1",
            "m2",
            "2026-02-01 10:00:00",
            1,
            "Gamma",
            listOf("Azir", "Vi", "Corki", "Ahri", "Sylas"),
            listOf("Rumble", "Sejuani", "Azir2", "Varus", "Rell2")
        ),
        game(
            "m2g2",
            "m2",
            "2026-02-01 11:00:00",
            2,
            "Gamma",
            listOf("Vi", "Corki", "Rell", "Ahri", "Jayce"),
            listOf("Rumble", "Vi2", "Orianna", "Varus", "Nautilus"),
            tournament = "Cup Summer"
        ),
        game(
            "m3g1",
            "m3",
            "2026-03-01 10:00:00",
            1,
            "Beta",
            listOf("Azir", "Vi", "Rell", "Yone", "Sylas"),
            listOf("Gnar", "Vi2", "Orianna", "Kaisa", "Rell2"),
            alphaTop = "NewTop"
        ),
    )
    private val alpha = TeamGames("Alpha", games.shuffled(java.util.Random(7)))

    @Test
    fun tendenciesByGameNumber() {
        val t = buildTendencies(alpha)
        assertEquals(3, t.series)
        assertEquals(6, t.games)
        assertEquals("2026-01-10", t.firstGame)
        assertEquals("2026-03-01", t.lastGame)
        assertEquals(listOf("Cup Spring", "Cup Summer"), t.tournaments)
        assertEquals(
            listOf(1 to 3, 2 to 2, 3 to 1),
            t.byGame.map { it.game to it.games },
            "game numbers 4 and 5 have no games and are left out"
        )

        val g1 = t.byGame[0]
        assertEquals(
            listOf(
                Rate("Azir", 3, 3),
                Rate("Sylas", 3, 3),
                Rate("Vi", 3, 3),
                Rate("Ahri", 2, 3),
                Rate("Rell", 2, 3),
                Rate("Corki", 1, 3)
            ),
            g1.bans,
            "top 6 bans of game 1, count then champion id",
        )
        assertEquals(ROLES, g1.picks.map { it.role })
        assertEquals("OldTop", g1.picks[0].player, "OldTop played top in 2 of the 3 game 1s; disambiguation removed")
        assertEquals(listOf(Rate("Rumble", 2, 3), Rate("Gnar", 1, 3)), g1.picks[0].picks)
        assertEquals(listOf(Rate("Varus", 2, 3), Rate("Kaisa", 1, 3)), g1.picks[3].picks)

        val g2 = t.byGame[1]
        assertEquals(
            listOf(Rate("Ahri", 2, 2), Rate("Corki", 2, 2), Rate("Jayce", 2, 2), Rate("Rell", 2, 2)),
            g2.bans.take(4)
        )
        assertEquals(listOf(Rate("Nautilus", 2, 2)), g2.picks[4].picks)
        assertEquals(listOf(Rate("Sion", 1, 1)), t.byGame[2].picks[0].picks)
    }

    @Test
    fun rosterIsTheLatestGameAndPoolsFollowThatPlayer() {
        val team = buildTeam(alpha)
        assertEquals("alpha", team.team.slug)
        assertEquals(6, team.games)
        assertEquals(3, team.series)
        assertEquals("2026-03-01", team.lastPlayed)
        assertEquals("NewTop", team.players[0].name)
        assertEquals(1, team.players[0].games)
        assertEquals(listOf("Gnar"), team.pools[0].champions.map { it.championId })
        val bot = team.pools[3].champions
        assertEquals(listOf("Varus" to 3, "Kaisa" to 2, "Draven" to 1), bot.map { it.championId to it.games })
        assertEquals(listOf(3, 1, 1), bot.map { it.wins })
    }

    @Test
    fun headToHeadCountsSeriesPerOrderedPair() {
        val teams = listOf(alpha, TeamGames("Beta", games), TeamGames("Gamma", games))
        val h2h = buildHeadToHead(teams).associate { (it.team to it.opponent) to it.series }
        assertEquals(2, h2h["alpha" to "beta"])
        assertEquals(2, h2h["beta" to "alpha"])
        assertEquals(1, h2h["alpha" to "gamma"])
        assertEquals(0, h2h["beta" to "gamma"])
        assertEquals(6, h2h.size)
    }

    @Test
    fun slugsAndNames() {
        assertEquals("team-liquid", slugOf("Team Liquid"))
        assertEquals("lyon", slugOf("LYON (2024 American Team)"))
        assertEquals("gen-g", slugOf("Gen.G"))
    }
}
