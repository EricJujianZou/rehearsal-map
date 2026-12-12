package rehearsalmap.model

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive

/** Shared Json instance: field order as declared, nulls written out. */
val JSON = Json {
    encodeDefaults = true
    explicitNulls = true
    ignoreUnknownKeys = true
}

/**
 * Writes a [JsonElement] as text with full control over layout, so every build writes the same bytes.
 *
 * Containers nested less than [expandDepth] levels deep go one entry per line with a 2-space indent,
 * which is the layout the IntelliJ IDEA JSON formatter leaves unchanged (`"key": value`, one array
 * element per line). Deeper containers are written compact on one line.
 */
fun jsonText(element: JsonElement, expandDepth: Int = Int.MAX_VALUE): String {
    val out = StringBuilder()
    writeElement(out, element, 0, expandDepth)
    out.append('\n')
    return out.toString()
}

private fun writeElement(out: StringBuilder, element: JsonElement, depth: Int, expandDepth: Int) {
    when (element) {
        is JsonObject -> writeContainer(out, '{', '}', element.entries.toList(), depth, expandDepth) { (key, value) ->
            out.append(JsonPrimitive(key).toString())
            out.append(if (depth < expandDepth) ": " else ":")
            writeElement(out, value, depth + 1, expandDepth)
        }

        is JsonArray -> writeContainer(out, '[', ']', element.toList(), depth, expandDepth) { value ->
            writeElement(out, value, depth + 1, expandDepth)
        }

        JsonNull -> out.append("null")
        is JsonPrimitive -> out.append(element.toString())
    }
}

private fun <T> writeContainer(
    out: StringBuilder,
    open: Char,
    close: Char,
    items: List<T>,
    depth: Int,
    expandDepth: Int,
    writeItem: (T) -> Unit,
) {
    out.append(open)
    if (items.isEmpty()) {
        out.append(close)
        return
    }
    val expand = depth < expandDepth
    items.forEachIndexed { index, item ->
        if (index > 0) out.append(',')
        if (expand) out.append('\n').append("  ".repeat(depth + 1))
        writeItem(item)
    }
    if (expand) out.append('\n').append("  ".repeat(depth))
    out.append(close)
}
