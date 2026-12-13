package rehearsalmap.build

import rehearsalmap.model.Champion
import rehearsalmap.model.DdChampion
import java.io.File

const val ALIASES_PATH = "engine/aliases.txt"

/** Lower case, ASCII letters and digits only. The TypeScript import parser normalizes cells the same way. */
fun normalize(text: String): String = text.lowercase().filter { it in 'a'..'z' || it in '0'..'9' }

/** The ID of a champion that Data Dragon does not know: the name with only its letters kept. */
fun fallbackId(name: String): String = name.filter { it.isLetter() }

/** One `alias=ChampionId` line of engine/aliases.txt. */
data class HandAlias(val alias: String, val championId: String)

/** Reads engine/aliases.txt: one `alias=ChampionId` per line, `#` comments and blank lines skipped. */
fun parseAliases(text: String): List<HandAlias> = text.lines()
    .map { it.substringBefore('#').trim() }
    .filter { it.isNotEmpty() }
    .map { line ->
        val parts = line.split('=')
        require(parts.size == 2 && parts.all { it.isNotBlank() }) { "aliases.txt: bad line '$line'" }
        HandAlias(normalize(parts[0]), parts[1].trim())
    }

fun loadAliases(file: File = File(ALIASES_PATH)): List<HandAlias> = parseAliases(file.readText())

/** Aliases a champion gets from its own id and name: normalized id, normalized name, every name word of 4+ letters. */
fun ownAliases(id: String, name: String): Set<String> {
    val words = name.split(Regex("\\s+")).map(::normalize).filter { it.length >= 4 }
    return (listOf(normalize(id), normalize(name)) + words).filter { it.isNotEmpty() }.toSet()
}

/** Every alias candidate per champion id; an alias that maps to two champions is dropped. */
fun aliasTable(champions: List<Pair<String, String>>, hand: List<HandAlias>): Map<String, String> {
    val ids = champions.map { it.first }.toSet()
    val owners = sortedMapOf<String, MutableSet<String>>()
    champions.forEach { champion ->
        ownAliases(champion.first, champion.second).forEach { owners.getOrPut(it) { sortedSetOf() } += champion.first }
    }
    hand.forEach { h ->
        require(h.championId in ids) { "aliases.txt: unknown champion id '${h.championId}' for alias '${h.alias}'" }
        owners.getOrPut(h.alias) { sortedSetOf() } += h.championId
    }
    return owners.filterValues { it.size == 1 }.mapValues { it.value.single() }
}

/** Champion list and a resolver from Leaguepedia champion names to champion ids. */
class ChampionTable(val champions: List<Champion>, private val byName: Map<String, String>) {
    private val byId = champions.associateBy { it.id }

    fun idOf(leaguepediaName: String): String =
        byName[leaguepediaName] ?: error("champion '$leaguepediaName' was not resolved")

    fun champion(id: String): Champion = byId.getValue(id)
}

/**
 * Builds champions.json (ARCH.md Engine `build`, Champions): Data Dragon champions plus every champion
 * name in the raw data. A raw name matches Data Dragon by normalized name, then normalized id, then a
 * unique alias ("Nunu" is Nunu & Willump, "Renata" is Renata Glasc). A name with no match gets
 * id = name with non-letters removed and icon null.
 */
fun buildChampions(ddragon: List<DdChampion>, rawNames: Collection<String>, hand: List<HandAlias>): ChampionTable {
    val ddPairs = ddragon.map { it.id to it.name }
    val ddByName = ddragon.associateBy({ normalize(it.name) }, { it.id })
    val ddById = ddragon.associateBy({ normalize(it.id) }, { it.id })
    val ddAliases = aliasTable(ddPairs, hand.filter { h -> ddragon.any { it.id == h.championId } })

    val extras = sortedMapOf<String, String>()
    val byName = sortedMapOf<String, String>()
    rawNames.toSortedSet().forEach { name ->
        val key = normalize(name)
        val id =
            ddByName[key] ?: ddById[key] ?: ddAliases[key] ?: fallbackId(name).also { extras.putIfAbsent(it, name) }
        byName[name] = id
    }

    val all = (ddPairs + extras.map { it.key to it.value }).sortedBy { it.first }
    val table = aliasTable(all, hand)
    val aliasesById = table.entries.groupBy({ it.value }, { it.key })
    val ddIds = ddragon.map { it.id }.toSet()
    val champions = all.map { champion ->
        val id = champion.first
        Champion(
            id = id,
            name = champion.second,
            icon = if (id in ddIds) "/champions/$id.png" else null,
            aliases = aliasesById[id].orEmpty().sorted(),
        )
    }
    return ChampionTable(champions, byName)
}
