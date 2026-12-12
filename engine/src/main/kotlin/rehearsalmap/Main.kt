package rehearsalmap

import java.io.File
import kotlin.system.exitProcess

// Entry point written by the scaffolder. The backend builder replaces the command bodies
// with the real fetch, build and sample code (ARCH.md Repo layout, engine/).

val COMMANDS = listOf("fetch", "build", "sample")

const val SNAPSHOT_PATH = "data/pro/snapshot.json"

fun usage(): String = "usage: engine <${COMMANDS.joinToString("|")}> [--check]"

fun main(args: Array<String>) {
    val command = args.firstOrNull()
    if (command == null || command !in COMMANDS) {
        System.err.println(usage())
        exitProcess(2)
    }
    if (command == "build" && "--check" in args && !File(SNAPSHOT_PATH).exists()) {
        System.err.println("build --check: $SNAPSHOT_PATH does not exist yet")
        exitProcess(1)
    }
    System.err.println("engine $command: not built yet")
    exitProcess(3)
}
