package rehearsalmap

import rehearsalmap.forecast.DraftModel
import rehearsalmap.forecast.SERIES_GAMES
import rehearsalmap.forecast.SeriesSimulator
import rehearsalmap.forecast.WeightTable
import rehearsalmap.forecast.thousandths
import rehearsalmap.forecast.toForecast
import rehearsalmap.model.ROLES
import java.util.SplittableRandom
import kotlin.test.Test
import kotlin.test.assertContentEquals
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class SeriesSimulatorTest {
    private val championCount = 80

    // Small, overlapping pools so that Fearless locks run the weighted tables dry and the uniform
    // fallback is exercised: every role draws from 4 champions, shared between both teams.
    private fun model(banOffset: Int): DraftModel = DraftModel(
        bans = (0 until SERIES_GAMES).map { game ->
            WeightTable.of((0 until 6).associate { (banOffset + game * 3 + it) % championCount to (6 - it).toDouble() })
        },
        picks = ROLES.indices.map { role ->
            WeightTable.of((0 until 4).associate { role * 4 + it to (4 - it).toDouble() })
        },
    )

    private val a = model(0)
    private val b = model(2)

    @Test
    fun noChampionTwiceInOneSeries() {
        val simulator = SeriesSimulator(championCount, a, b)
        val rng = SplittableRandom(20270112)
        val aBlueGames = IntArray(2)
        repeat(500) { series ->
            val games = simulator.series(rng)
            assertEquals(SERIES_GAMES, games.size)
            val picked = mutableSetOf<Int>()
            games.forEachIndexed { index, game ->
                aBlueGames[if (game.aBlue) 1 else 0]++
                val picks = (game.aPicks + game.bPicks).toList()
                assertTrue(
                    picks.all { it in 0 until championCount },
                    "series $series game ${index + 1}: every role filled"
                )
                assertEquals(10, picks.toSet().size, "series $series game ${index + 1}: 10 different picks")
                assertEquals(10, game.bans.toSet().size, "series $series game ${index + 1}: 10 different bans")
                assertTrue(
                    game.bans.none { it in picks },
                    "series $series game ${index + 1}: a banned champion was picked"
                )
                assertTrue(
                    picks.none { it in picked },
                    "series $series game ${index + 1}: a Fearless-locked champion was picked again"
                )
                assertTrue(
                    game.bans.none { it in picked },
                    "series $series game ${index + 1}: a locked champion was banned"
                )
                picked += picks
            }
            assertEquals(50, picked.size, "series $series: 50 different champions")
        }
        assertTrue(aBlueGames.all { it > 1000 }, "team A plays both sides: red ${aBlueGames[0]}, blue ${aBlueGames[1]}")
    }

    @Test
    fun sameSeedGivesTheSameForecast() {
        val first = SeriesSimulator(championCount, a, b).counts(500, 42)
        val second = SeriesSimulator(championCount, a, b).counts(500, 42)
        assertContentEquals(first, second)
        val other = SeriesSimulator(championCount, a, b).counts(500, 43)
        assertFalse(first.contentEquals(other), "a different seed should give different counts")

        val ids = (0 until championCount).map { "C%02d".format(it) }
        val forecast = toForecast("a", "b", 42, 500, first, ids)
        assertEquals(forecast, toForecast("a", "b", 42, 500, second, ids))
        assertEquals(ROLES, forecast.roles.map { it.role })
        forecast.roles.forEach { role ->
            assertEquals((1..5).toList(), role.games.map { it.game })
            role.games.forEach { game ->
                assertTrue(game.champions.all { it.p >= 0.02 && it.p <= 1.0 })
                assertEquals(game.champions.sortedByDescending { it.p }.map { it.p }, game.champions.map { it.p })
            }
        }
    }

    @Test
    fun everyGameCountsOneChampionPerRole() {
        val counts = SeriesSimulator(championCount, a, b).counts(300, 7)
        for (role in ROLES.indices) {
            for (game in 0 until SERIES_GAMES) {
                val base = (role * SERIES_GAMES + game) * championCount
                assertEquals(300, (0 until championCount).sumOf { counts[base + it] })
            }
        }
    }

    @Test
    fun probabilitiesRoundHalfUpToThousandths() {
        assertEquals(20, thousandths(80, 4000))
        assertEquals(20, thousandths(78, 4000))
        assertEquals(19, thousandths(77, 4000))
        assertEquals(1000, thousandths(4000, 4000))
    }
}
