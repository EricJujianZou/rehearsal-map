package rehearsalmap.sample

import rehearsalmap.build.CHAMPIONS_FILE
import rehearsalmap.build.HandAlias
import rehearsalmap.build.PRO_DIR
import rehearsalmap.build.SNAPSHOT_FILE
import rehearsalmap.build.loadAliases
import rehearsalmap.build.normalize
import rehearsalmap.model.ChampionsFile
import rehearsalmap.model.JSON
import rehearsalmap.model.ROLES
import rehearsalmap.model.Snapshot
import java.io.File
import java.time.LocalDate
import java.util.SplittableRandom

const val SAMPLE_PATH = "data/sample/sample-scrims.tsv"
const val SAMPLE_SEED = 20_261_214L
const val SAMPLE_HEADER = "Date\tPartner\tSide\tResult\tTop\tJungle\tMid\tADC\tSupport\tNotes"
const val SAMPLE_GAMES = 40
const val SAMPLE_DAYS = 14
const val SAMPLE_TEAM = "cloud9"

/** Champions per role the sheet draws from: the Cloud9 player's most played, so deeper picks are missing. */
const val POOL_DEPTH = 6

/** Cells that use a nickname from engine/aliases.txt, at least. */
const val MIN_NICKNAME_CELLS = 6

/** Share of the cells with a nickname available that use it. */
const val NICKNAME_SHARE = 0.3

/** How a person types a nickname: "J4", "TF" and "WW" in capitals, truncations such as "Ez" or "Naut" capitalized. */
fun nicknameText(alias: String, championName: String): String {
    val words = championName.split(Regex("\\s+")).map(::normalize)
    val abbreviation = alias.length <= 2 && words.none { it.startsWith(alias) }
    return if (abbreviation) alias.uppercase() else alias.replaceFirstChar { it.uppercase() }
}

val SAMPLE_START: LocalDate = LocalDate.of(2026, 12, 14)

/** A cell the import must flag, the champion the demo fixes it to, and champions the row must not hold elsewhere. */
data class FixCell(val role: String, val text: String, val championId: String, val blocks: Set<String>)

/** The 3 cells that need a fix. The demo script and the browser test name these exact strings. */
val FIX_CELLS = listOf(
    FixCell("jungle", "Sejuanni", "Sejuani", setOf("Sejuani")),
    FixCell("support", "Naut/Rell", "Nautilus", setOf("Nautilus", "Rell")),
    FixCell("mid", "Kas", "Kassadin", setOf("Kassadin")),
)

private val NOTES = listOf(
    "good early",
    "lost baron fight",
    "won lane, lost the 2v2",
    "drafted blind",
    "slow mid game",
    "practiced lvl 1 invade",
    "fine until 25 min",
    "throw at elder",
    "clean",
    "tried the new bot lane",
    "punished on vision",
    "comms were late",
)

private val MONTHS = listOf("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")

/** Date formats in turn by day: `12/14`, `2026-12-15`, `Dec 16`. */
fun sampleDate(day: Int): String {
    val date = SAMPLE_START.plusDays(day.toLong())
    return when (day % 3) {
        0 -> "${date.monthValue}/${date.dayOfMonth}"
        1 -> date.toString()
        else -> "${MONTHS[date.monthValue - 1]} ${date.dayOfMonth}"
    }
}

private class Row(
    val day: Int,
    val partner: String,
    val side: String,
    val result: String,
    val champions: MutableList<String>,
    val notes: String
) {
    val cells = MutableList(ROLES.size) { "" }
}

private fun weighted(rng: SplittableRandom, items: List<Pair<String, Int>>): String {
    var r = rng.nextInt(items.sumOf { it.second })
    for (item in items) {
        r -= item.second
        if (r < 0) return item.first
    }
    return items.last().first
}

/**
 * The sample scrim sheet (ARCH.md Engine `sample`): 40 Cloud9 games over 14 scrim days from 2026-12-14,
 * against partners drawn from the snapshot teams, each role drawn from the 6 most-played champions of
 * the Cloud9 player in that role. It has a Notes column, mixed date formats, at least 6 nickname cells,
 * one blank line, one repeated header line and exactly the 3 cells in [FIX_CELLS] that need a fix.
 * The text has no line break after the last row, so a parser that splits on line breaks sees exactly
 * 2 lines to skip.
 */
fun sampleSheet(snapshot: Snapshot, champions: ChampionsFile, hand: List<HandAlias>): String {
    val rng = SplittableRandom(SAMPLE_SEED)
    val team = snapshot.teams.single { it.team.slug == SAMPLE_TEAM }
    val pools = ROLES.map { role ->
        team.pools.single { it.role == role }.champions.take(POOL_DEPTH).map { it.championId to it.games }
    }
    val partners = snapshot.teams.filter { it.team.slug != SAMPLE_TEAM }.map { it.team.name }
    val byId = champions.champions.associateBy { it.id }
    val nicknames = hand.groupBy({ it.championId }, { it.alias }).mapValues { (id, aliases) ->
        val champion = byId.getValue(id)
        aliases.filter { it != normalize(champion.id) && it != normalize(champion.name) && it in champion.aliases }
    }.filterValues { it.isNotEmpty() }

    val gamesPerDay = IntArray(SAMPLE_DAYS) { 3 }
    val shortDays = mutableSetOf<Int>()
    while (shortDays.size < SAMPLE_DAYS * 3 - SAMPLE_GAMES) shortDays += rng.nextInt(SAMPLE_DAYS)
    shortDays.forEach { gamesPerDay[it] = 2 }

    val rows = mutableListOf<Row>()
    var lastPartner = ""
    for (day in 0 until SAMPLE_DAYS) {
        val partner = partners.filter { it != lastPartner }.let { it[rng.nextInt(it.size)] }
        lastPartner = partner
        val firstBlue = rng.nextBoolean()
        repeat(gamesPerDay[day]) { game ->
            val picks = mutableListOf<String>()
            ROLES.indices.forEach { role ->
                picks += weighted(rng, pools[role].filter { it.first !in picks })
            }
            rows += Row(
                day = day,
                partner = partner,
                side = if ((game % 2 == 0) == firstBlue) "Blue" else "Red",
                result = if (rng.nextDouble() < 0.55) "W" else "L",
                champions = picks,
                notes = if (rng.nextBoolean()) NOTES[rng.nextInt(NOTES.size)] else "",
            )
        }
    }
    rows.forEach { row -> ROLES.indices.forEach { row.cells[it] = byId.getValue(row.champions[it]).name } }

    // The 3 fix cells go on 3 different days, in rows where the fixed champion keeps the row's 5 champions distinct.
    val fixedRows = mutableSetOf<Int>()
    FIX_CELLS.forEach { fix ->
        val role = ROLES.indexOf(fix.role)
        val usedDays = fixedRows.map { rows[it].day }.toSet()
        val candidates = rows.indices.filter { i ->
            i !in fixedRows && rows[i].day !in usedDays &&
                    rows[i].champions.filterIndexed { r, _ -> r != role }.none { it in fix.blocks }
        }
        val index = candidates[rng.nextInt(candidates.size)]
        fixedRows += index
        rows[index].champions[role] = fix.championId
        rows[index].cells[role] = fix.text
    }

    // Nicknames: about a third of the cells whose champion has one, and at least MIN_NICKNAME_CELLS.
    val eligible = rows.indices.flatMap { i -> ROLES.indices.map { i to it } }
        .filter { cell ->
            val row = rows[cell.first]
            val role = cell.second
            row.cells[role] == byId[row.champions[role]]?.name && row.champions[role] in nicknames
        }
    check(eligible.size >= MIN_NICKNAME_CELLS) { "only ${eligible.size} cells have a nickname in aliases.txt" }
    val chosen = eligible.filter { rng.nextDouble() < NICKNAME_SHARE }.toMutableList()
    eligible.filter { it !in chosen }.take((MIN_NICKNAME_CELLS - chosen.size).coerceAtLeast(0)).forEach { chosen += it }
    chosen.forEach { cell ->
        val row = rows[cell.first]
        val role = cell.second
        val options = nicknames.getValue(row.champions[role])
        val alias = options[rng.nextInt(options.size)]
        row.cells[role] = nicknameText(alias, byId.getValue(row.champions[role]).name)
    }

    val lines = mutableListOf(SAMPLE_HEADER)
    rows.forEachIndexed { i, row ->
        if (i > 0 && row.day != rows[i - 1].day) {
            if (row.day == 5) lines += ""
            if (row.day == 10) lines += SAMPLE_HEADER
        }
        lines += (listOf(
            sampleDate(row.day),
            row.partner,
            row.side,
            row.result
        ) + row.cells + row.notes).joinToString("\t")
    }
    return lines.joinToString("\n")
}

/** `sample`: reads the built snapshot.json and champions.json and writes data/sample/sample-scrims.tsv. */
fun writeSampleSheet(log: (String) -> Unit = { System.err.println(it) }) {
    val snapshot = JSON.decodeFromString<Snapshot>(File(PRO_DIR, SNAPSHOT_FILE).readText())
    val champions = JSON.decodeFromString<ChampionsFile>(File(PRO_DIR, CHAMPIONS_FILE).readText())
    val text = sampleSheet(snapshot, champions, loadAliases())
    File(SAMPLE_PATH).apply { parentFile.mkdirs() }.writeText(text)
    log("Wrote $SAMPLE_PATH (${text.lines().size} lines)")
}
