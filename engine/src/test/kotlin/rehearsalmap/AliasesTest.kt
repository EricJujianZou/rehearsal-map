package rehearsalmap

import rehearsalmap.build.CHAMPIONS_FILE
import rehearsalmap.build.HandAlias
import rehearsalmap.build.PRO_DIR
import rehearsalmap.build.aliasTable
import rehearsalmap.build.buildChampions
import rehearsalmap.build.loadAliases
import rehearsalmap.build.normalize
import rehearsalmap.model.ChampionsFile
import rehearsalmap.model.DdChampion
import rehearsalmap.model.JSON
import java.io.File
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

class AliasesTest {
    private val committed = JSON.decodeFromString<ChampionsFile>(File(PRO_DIR, CHAMPIONS_FILE).readText())

    @Test
    fun noAliasMapsToTwoChampions() {
        val owners =
            committed.champions.flatMap { c -> c.aliases.map { it to c.id } }.groupBy({ it.first }, { it.second })
        val shared = owners.filterValues { it.size > 1 }
        assertTrue(shared.isEmpty(), "aliases on two champions: $shared")
        assertEquals(
            committed.champions.map { it.id }.sorted(),
            committed.champions.map { it.id },
            "champions sorted by id"
        )
        committed.champions.forEach { c ->
            assertTrue(c.aliases.all { it == normalize(it) && it.isNotEmpty() }, "${c.id}: aliases must be normalized")
            assertEquals(c.aliases.sorted().distinct(), c.aliases, "${c.id}: aliases sorted and unique")
        }
    }

    @Test
    fun everyHandAliasResolvesToItsChampion() {
        val byAlias = committed.champions.flatMap { c -> c.aliases.map { it to c.id } }.toMap()
        loadAliases().forEach { h ->
            assertEquals(h.championId, byAlias[h.alias], "aliases.txt: ${h.alias}=${h.championId}")
        }
        listOf(
            "j4",
            "tf",
            "mf",
            "gp",
            "lb",
            "tk",
            "xin",
            "naut",
            "asol",
            "kog",
            "cass",
            "ez",
            "voli",
            "mord",
            "wukong",
            "ksante",
            "kaisa",
            "reksai",
            "nunu"
        )
            .forEach { assertTrue(it in byAlias, "ARCH.md requires the alias $it") }
    }

    @Test
    fun anAliasOnTwoChampionsIsDropped() {
        val table = aliasTable(
            listOf("Alpha" to "Alpha Stone", "Beta" to "Stone Beta"),
            listOf(HandAlias("al", "Alpha"), HandAlias("beta", "Beta")),
        )
        assertNull(table["stone"])
        assertEquals("Alpha", table["alphastone"])
        assertEquals("Alpha", table["al"])
        assertEquals("Beta", table["beta"])
    }

    @Test
    fun leaguepediaNamesMatchDataDragonByNameIdOrAlias() {
        val ddragon = listOf(
            DdChampion("MonkeyKing", "Wukong"),
            DdChampion("Nunu", "Nunu & Willump"),
            DdChampion("Renata", "Renata Glasc"),
            DdChampion("KSante", "K'Sante"),
        )
        val table = buildChampions(ddragon, listOf("Wukong", "Nunu", "Renata", "K'Sante", "New Champ"), emptyList())
        assertEquals("MonkeyKing", table.idOf("Wukong"))
        assertEquals("Nunu", table.idOf("Nunu"))
        assertEquals("Renata", table.idOf("Renata"))
        assertEquals("KSante", table.idOf("K'Sante"))
        assertEquals("NewChamp", table.idOf("New Champ"))
        val extra = table.champion("NewChamp")
        assertNull(extra.icon)
        assertEquals("New Champ", extra.name)
        assertEquals(listOf("champ", "newchamp"), extra.aliases)
        assertEquals("/champions/MonkeyKing.png", table.champion("MonkeyKing").icon)
        assertEquals(listOf("monkeyking", "wukong"), table.champion("MonkeyKing").aliases)
    }
}
