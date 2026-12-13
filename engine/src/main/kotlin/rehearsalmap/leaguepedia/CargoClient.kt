package rehearsalmap.leaguepedia

import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import rehearsalmap.model.JSON
import java.io.IOException
import java.net.URI
import java.net.URLEncoder
import java.net.http.HttpClient
import java.net.http.HttpRequest
import java.net.http.HttpResponse
import java.time.Duration

const val CARGO_API = "https://lol.fandom.com/api.php"
const val USER_AGENT = "rehearsal-map-engine/1.0 (hackathon project)"

/**
 * Slow anonymous client for the Leaguepedia Cargo API (ARCH.md engine `fetch`): at most one request
 * every [minIntervalMs], and on `ratelimited`, HTTP 429, 5xx or a network error it waits 30, 60, 120,
 * 240 then 480 seconds, giving up after the fifth retry.
 */
class CargoClient(
    private val minIntervalMs: Long = 8_000,
    private val backoffSeconds: List<Long> = listOf(30, 60, 120, 240, 480),
    private val log: (String) -> Unit = { System.err.println(it) },
) {
    private val http = HttpClient.newBuilder()
        .connectTimeout(Duration.ofSeconds(30))
        .followRedirects(HttpClient.Redirect.NORMAL)
        .build()
    private var lastRequestAt = 0L

    /** Runs one `cargoquery` and returns the response body as fetched. */
    fun query(params: Map<String, String>): String {
        val all = linkedMapOf("action" to "cargoquery", "format" to "json") + params
        val query = all.entries.joinToString("&") { (k, v) -> "${encode(k)}=${encode(v)}" }
        val uri = URI.create("$CARGO_API?$query")
        var attempt = 0
        while (true) {
            val failure = try {
                val response = send(uri)
                when {
                    response.statusCode() == 429 || response.statusCode() >= 500 -> "HTTP ${response.statusCode()}"
                    response.statusCode() != 200 -> error("Cargo API returned HTTP ${response.statusCode()}")
                    else -> {
                        val code = errorCode(response.body())
                        when (code) {
                            null -> return response.body()
                            "ratelimited", "invalid-json" -> code
                            else -> error("Cargo API error $code: ${response.body().take(300)}")
                        }
                    }
                }
            } catch (e: IOException) {
                "network error: ${e.message}"
            }
            if (attempt >= backoffSeconds.size) error("Cargo API: giving up after ${backoffSeconds.size} retries ($failure)")
            val wait = backoffSeconds[attempt]
            attempt++
            log("  $failure, retry $attempt of ${backoffSeconds.size} in $wait s")
            Thread.sleep(wait * 1000)
        }
    }

    private fun send(uri: URI): HttpResponse<String> {
        val waitMs = lastRequestAt + minIntervalMs - System.currentTimeMillis()
        if (waitMs > 0) Thread.sleep(waitMs)
        val request = HttpRequest.newBuilder(uri)
            .header("User-Agent", USER_AGENT)
            .timeout(Duration.ofSeconds(60))
            .GET()
            .build()
        try {
            return http.send(request, HttpResponse.BodyHandlers.ofString())
        } finally {
            lastRequestAt = System.currentTimeMillis()
        }
    }

    private fun errorCode(body: String): String? {
        val root = runCatching { JSON.parseToJsonElement(body).jsonObject }.getOrNull() ?: return "invalid-json"
        return root["error"]?.jsonObject?.get("code")?.jsonPrimitive?.content
    }

    private fun encode(value: String): String = URLEncoder.encode(value, Charsets.UTF_8)
}
