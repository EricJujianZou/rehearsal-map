package rehearsalmap

import rehearsalmap.build.CHAMPIONS_FILE
import rehearsalmap.build.PRO_DIR
import rehearsalmap.build.SNAPSHOT_FILE
import rehearsalmap.build.loadAliases
import rehearsalmap.build.normalize
import rehearsalmap.model.ChampionsFile
import rehearsalmap.model.JSON
import rehearsalmap.model.ROLES
import rehearsalmap.model.Snapshot
import rehearsalmap.sample.FIX_CELLS
import rehearsalmap.sample.POOL_DEPTH
import rehearsalmap.sample.SAMPLE_GAMES
import rehearsalmap.sample.SAMPLE_HEADER
import rehearsalmap.sample.SAMPLE_PATH
import rehearsalmap.sample.SAMPLE_TEAM
import rehearsalmap.sample.sampleSheet
import java.io.File
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotNull
import kotlin.test.assertTrue

/** Optimal string alignment distance (Damerau-Levenshtein with adjacent transpositions), as the import parser uses. */
fun damerauLevenshtein(a: String, b: String): Int {
    val d = Array(a.length + 1) { i -> IntArray(b.length + 1) { j -> if (i == 0) j else if (j == 0) i else 0 } }
    for (i in 1..a.length) {
        for (j in 1..b.length) {
            val cost = if (a[i - 1] == b[j - 1]) 0 else 1
            d[i][j] = minOf(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
            if (i > 1 && j > 1 && a[i - 1] == b[j - 2] && a[i - 2] == b[j - 1]) d[i][j] =
                minOf(d[i][j], d[i - 2][j - 2] + 1)
        }
    }
    return d[a.length][b.length]
}

class SampleSheetTest {
    private val text = File(SAMPLE_PATH).readText()
    private val champions = JSON.decodeFromString<ChampionsFile>(File(PRO_DIR, CHAMPIONS_FILE).readText())
    private val snapshot = JSON.decodeFromString<Snapshot>(File(PRO_DIR, SNAPSHOT_FILE).readText())
    private val aliasOwner = champions.champions.flatMap { c -> c.aliases.map { it to c.id } }.toMap()
    private val lines = text.split("\n")
    private val rows = lines.drop(1).filter { it.isNotEmpty() && it != SAMPLE_HEADER }.map { it.split("\t") }

    /** Champion cells (role, text) that are not an exact alias: the cells the import flags. */
    private val flagged = rows.flatMap { row -> ROLES.indices.map { ROLES[it] to row[4 + it] } }
        .filter { normalize(it.second) !in aliasOwner }

    @Test
    fun committedSheetIsWhatSampleWrites() {
        assertEquals(sampleSheet(snapshot, champions, loadAliases()), text, "run the engine sample command and commit")
    }

    @Test
    fun shapeOfTheSheet() {
        assertEquals(SAMPLE_HEADER, lines.first())
        assertFalse(text.endsWith("\n"), "no line break after the last row, so only the 2 planted lines are skipped")
        assertEquals(1, lines.count { it.isEmpty() }, "one blank line")
        assertEquals(2, lines.count { it == SAMPLE_HEADER }, "one repeated header line")
        assertEquals(SAMPLE_GAMES, rows.size)
        rows.forEach { assertEquals(10, it.size, "10 tab-separated columns: $it") }
        assertTrue(rows.all { it[2] == "Blue" || it[2] == "Red" })
        assertTrue(rows.all { it[3] == "W" || it[3] == "L" })

        val dates = rows.map { it[0] }
        assertEquals(14, dates.distinct().size, "14 scrim days")
        assertEquals("12/14", dates.first())
        assertTrue(dates.any { Regex("""^\d{1,2}/\d{1,2}$""").matches(it) })
        assertTrue(dates.any { Regex("""^2026-12-\d{2}$""").matches(it) })
        assertTrue(dates.any { Regex("""^Dec \d{1,2}$""").matches(it) })
        assertTrue("2026-12-15" in dates && "Dec 16" in dates)
        assertTrue(rows.any { it[9].isNotEmpty() }, "Notes column has text")

        val partners = snapshot.teams.filter { it.team.slug != SAMPLE_TEAM }.map { it.team.name }.toSet()
        assertTrue(rows.all { it[1] in partners }, "partners are snapshot teams")
    }

    @Test
    fun exactlyTheThreeFixCells() {
        assertEquals(setOf("jungle" to "Sejuanni", "support" to "Naut/Rell", "mid" to "Kas"), flagged.toSet())
        assertEquals(3, flagged.size)
        assertEquals(FIX_CELLS.map { it.role to it.text }.toSet(), flagged.toSet())

        // Sejuanni: a misspelling within distance 2 of Sejuani that is not an alias itself.
        assertTrue(damerauLevenshtein("sejuanni", "sejuani") <= 2)
        assertEquals("Sejuani", aliasOwner["sejuani"])
        assertFalse("sejuanni" in aliasOwner)

        // Naut/Rell: two champions in one cell, both exact aliases.
        assertEquals("Nautilus", aliasOwner["naut"])
        assertEquals("Rell", aliasOwner["rell"])

        // Kas: 3 letters, so only distance 1 counts as close; no alias is that close, and one alias starts with it.
        val close = aliasOwner.keys.filter { damerauLevenshtein("kas", it) <= 1 }
        assertTrue(close.isEmpty(), "aliases within distance 1 of kas: $close")
        assertEquals(listOf("Kassadin"), aliasOwner.filterKeys { it.startsWith("kas") }.values.distinct())
    }

    @Test
    fun championsComeFromCloud9PoolsAndAreDistinctPerRow() {
        val fixedChampion = FIX_CELLS.associate { it.text to it.championId }
        val team = snapshot.teams.single { it.team.slug == SAMPLE_TEAM }
        rows.forEach { row ->
            val ids =
                ROLES.indices.map { fixedChampion[row[4 + it]] ?: assertNotNull(aliasOwner[normalize(row[4 + it])]) }
            assertEquals(5, ids.toSet().size, "5 distinct champions: $row")
            if ("Naut/Rell" in row) assertFalse("Rell" in ids, "Rell elsewhere in the Naut/Rell row: $row")
            ROLES.forEachIndexed { index, role ->
                if (row[4 + index] in fixedChampion) return@forEachIndexed
                val top = team.pools.single { it.role == role }.champions.take(POOL_DEPTH).map { it.championId }
                assertTrue(ids[index] in top, "$role ${ids[index]} is not one of Cloud9's $POOL_DEPTH most played")
            }
        }
    }

    @Test
    fun atLeastSixNicknameCells() {
        val hand = loadAliases().map { it.alias }.toSet()
        val byId = champions.champions.associateBy { it.id }
        val nicknames = rows.flatMap { row -> ROLES.indices.map { row[4 + it] } }.filter { cell ->
            val key = normalize(cell)
            val champion = aliasOwner[key]?.let(byId::getValue)
            champion != null && key in hand && key != normalize(champion.id) && key != normalize(champion.name)
        }
        assertTrue(nicknames.size >= 6, "nickname cells: $nicknames")
    }
}
