package rehearsalmap.forecast

import rehearsalmap.model.ForecastChampion
import rehearsalmap.model.ForecastGame
import rehearsalmap.model.ForecastRole
import rehearsalmap.model.ROLES
import rehearsalmap.model.SnapshotForecast
import java.util.SplittableRandom

const val SIMULATIONS = 4_000
const val SERIES_GAMES = 5
const val BASE_SEED = 20_270_112L

/** Forecast probabilities below this (after rounding to 3 decimals) are not stored. */
const val MIN_THOUSANDTHS = 20

/** Champion indices with a draw weight each. */
class WeightTable(val champions: IntArray, val weights: DoubleArray) {
    init {
        require(champions.size == weights.size)
    }

    companion object {
        /** Entries with weight above 0, in champion index order. */
        fun of(weights: Map<Int, Double>): WeightTable {
            val entries = weights.filter { it.value > 0.0 }.toSortedMap()
            return WeightTable(entries.keys.toIntArray(), entries.values.toDoubleArray())
        }
    }
}

/**
 * One team's draft model: [bans] per game number 1 to 5 (the team's ban counts for that game number,
 * or for all its games when that number has fewer than 5 games), [picks] per role in ROLES order
 * (player's games on the champion + 2 x the champion's share of all snapshot games in that role).
 */
class DraftModel(val bans: List<WeightTable>, val picks: List<WeightTable>) {
    init {
        require(bans.size == SERIES_GAMES && picks.size == ROLES.size)
    }
}

/** One simulated game: picks per role in ROLES order for team A and team B, and the 10 bans. */
class GameDraft(val aBlue: Boolean, val aPicks: IntArray, val bPicks: IntArray, val bans: IntArray)

/** Draft order of one game: blue = side 0, red = side 1; ban phase 1, pick phase 1, ban phase 2, pick phase 2. */
private val DRAFT_SIDE = intArrayOf(0, 1, 0, 1, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1, 0, 1, 0, 0, 1)
private val DRAFT_IS_PICK = BooleanArray(20) { it in 6..11 || it >= 16 }

/**
 * Hard Fearless Monte Carlo for team A against team B (ARCH.md Engine `build`, Forecast). Each game of a
 * 5-game series draws the blue side 50/50, then runs the standard draft order. Locked (picked earlier in
 * the series by either team), banned and already picked champions are excluded; when every weighted
 * champion is excluded, the draw is uniform over the remaining champions. Not thread safe: use one
 * simulator per thread.
 */
class SeriesSimulator(private val championCount: Int, private val a: DraftModel, private val b: DraftModel) {
    private val seriesLock = IntArray(championCount)
    private val gameMark = IntArray(championCount)
    private var seriesStamp = 0
    private var gameStamp = 0

    /** Counts per role, game and champion of series where A's player in that role played the champion. */
    fun counts(simulations: Int, seed: Long): IntArray {
        val counts = IntArray(ROLES.size * SERIES_GAMES * championCount)
        val rng = SplittableRandom(seed)
        repeat(simulations) {
            runSeries(rng) { game, draft ->
                for (role in ROLES.indices) counts[(role * SERIES_GAMES + game) * championCount + draft.aPicks[role]]++
            }
        }
        return counts
    }

    /** Runs one series and returns its games, for tests. */
    fun series(rng: SplittableRandom): List<GameDraft> {
        val games = mutableListOf<GameDraft>()
        runSeries(rng) { _, draft -> games += draft }
        return games
    }

    private fun isFree(champion: Int) = seriesLock[champion] != seriesStamp && gameMark[champion] != gameStamp

    private fun runSeries(rng: SplittableRandom, onGame: (Int, GameDraft) -> Unit) {
        seriesStamp++
        for (game in 0 until SERIES_GAMES) {
            gameStamp++
            val aBlue = rng.nextBoolean()
            val aPicks = IntArray(ROLES.size) { -1 }
            val bPicks = IntArray(ROLES.size) { -1 }
            val aOpen = IntArray(ROLES.size) { it }
            val bOpen = IntArray(ROLES.size) { it }
            var aOpenCount = ROLES.size
            var bOpenCount = ROLES.size
            val bans = IntArray(10)
            var banCount = 0
            for (step in DRAFT_SIDE.indices) {
                val teamA = (DRAFT_SIDE[step] == 0) == aBlue
                val model = if (teamA) a else b
                if (!DRAFT_IS_PICK[step]) {
                    val champion = draw(model.bans[game], rng)
                    gameMark[champion] = gameStamp
                    bans[banCount++] = champion
                    continue
                }
                val open = if (teamA) aOpen else bOpen
                val openCount = if (teamA) aOpenCount else bOpenCount
                val slot = rng.nextInt(openCount)
                val role = open[slot]
                open[slot] = open[openCount - 1]
                if (teamA) aOpenCount-- else bOpenCount--
                val champion = draw(model.picks[role], rng)
                gameMark[champion] = gameStamp
                if (teamA) aPicks[role] = champion else bPicks[role] = champion
            }
            for (champion in aPicks) seriesLock[champion] = seriesStamp
            for (champion in bPicks) seriesLock[champion] = seriesStamp
            onGame(game, GameDraft(aBlue, aPicks, bPicks, bans))
        }
    }

    private fun draw(table: WeightTable, rng: SplittableRandom): Int {
        val champions = table.champions
        val weights = table.weights
        var total = 0.0
        for (i in champions.indices) if (isFree(champions[i])) total += weights[i]
        if (total > 0.0) {
            var r = rng.nextDouble() * total
            var last = -1
            for (i in champions.indices) {
                if (!isFree(champions[i])) continue
                last = champions[i]
                r -= weights[i]
                if (r < 0.0) return champions[i]
            }
            return last
        }
        var free = 0
        for (c in 0 until championCount) if (isFree(c)) free++
        check(free > 0) { "no champion left to draw" }
        var k = rng.nextInt(free)
        for (c in 0 until championCount) {
            if (!isFree(c)) continue
            if (k == 0) return c
            k--
        }
        error("unreachable")
    }
}

/** p in thousandths, rounded half up: round(1000 * count / simulations). */
fun thousandths(count: Int, simulations: Int): Int = ((2_000L * count + simulations) / (2L * simulations)).toInt()

/** Turns simulator counts into the stored forecast: p rounded to 3 decimals, kept when at least 0.02. */
fun toForecast(
    team: String,
    opponent: String,
    seed: Long,
    simulations: Int,
    counts: IntArray,
    championIds: List<String>
): SnapshotForecast {
    val championCount = championIds.size
    val roles = ROLES.mapIndexed { role, roleName ->
        ForecastRole(
            role = roleName,
            games = (0 until SERIES_GAMES).map { game ->
                val base = (role * SERIES_GAMES + game) * championCount
                val kept = (0 until championCount)
                    .map { it to counts[base + it] }
                    .filter { thousandths(it.second, simulations) >= MIN_THOUSANDTHS }
                    .sortedWith(compareByDescending<Pair<Int, Int>> { it.second }.thenBy { championIds[it.first] })
                ForecastGame(
                    game + 1,
                    kept.map { ForecastChampion(championIds[it.first], thousandths(it.second, simulations) / 1000.0) })
            },
        )
    }
    return SnapshotForecast(team, opponent, simulations, seed, roles)
}
