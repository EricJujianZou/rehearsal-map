package rehearsalmap.ddragon

import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import rehearsalmap.leaguepedia.USER_AGENT
import rehearsalmap.model.JSON
import java.io.File
import java.io.IOException
import java.net.URI
import java.net.http.HttpClient
import java.net.http.HttpRequest
import java.net.http.HttpResponse
import java.time.Duration

const val DDRAGON = "https://ddragon.leagueoflegends.com"

/** Riot Data Dragon: latest version, champion list and square icons. No key and no rate limit. */
class DataDragon(private val log: (String) -> Unit = { System.err.println(it) }) {
    private val http = HttpClient.newBuilder()
        .connectTimeout(Duration.ofSeconds(30))
        .followRedirects(HttpClient.Redirect.NORMAL)
        .build()

    fun latestVersion(): String =
        JSON.parseToJsonElement(String(get("$DDRAGON/api/versions.json"))).jsonArray.first().jsonPrimitive.content

    /** The `champion.json` body as fetched. */
    fun championJson(version: String): String = String(get("$DDRAGON/cdn/$version/data/en_US/champion.json"))

    fun championIds(championJson: String): List<String> =
        JSON.parseToJsonElement(championJson).jsonObject["data"]!!.jsonObject.keys.sorted()

    fun downloadIcon(version: String, id: String, target: File) {
        target.writeBytes(get("$DDRAGON/cdn/$version/img/champion/$id.png"))
    }

    private fun get(url: String): ByteArray {
        val request = HttpRequest.newBuilder(URI.create(url))
            .header("User-Agent", USER_AGENT)
            .timeout(Duration.ofSeconds(60))
            .GET()
            .build()
        var lastError = ""
        repeat(4) { attempt ->
            try {
                val response = http.send(request, HttpResponse.BodyHandlers.ofByteArray())
                if (response.statusCode() == 200) return response.body()
                lastError = "HTTP ${response.statusCode()}"
                if (response.statusCode() in 400..499) error("Data Dragon $url: $lastError")
            } catch (e: IOException) {
                lastError = "network error: ${e.message}"
            }
            log("  Data Dragon $url: $lastError, retry ${attempt + 1}")
            Thread.sleep(2_000L * (attempt + 1))
        }
        error("Data Dragon $url: $lastError")
    }
}
