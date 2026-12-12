package rehearsalmap

import rehearsalmap.build.runBuild
import rehearsalmap.leaguepedia.Fetch
import rehearsalmap.sample.writeSampleSheet
import java.io.File
import kotlin.system.exitProcess

// Engine entry point (ARCH.md Engine commands): fetch, build, build --check, sample.
// Run from the repo root: ./engine/gradlew -p engine run --args="<command>"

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
    when (command) {
        "fetch" -> Fetch().run()
        "build" -> exitProcess(runBuild(check = "--check" in args))
        "sample" -> writeSampleSheet()
    }
}
