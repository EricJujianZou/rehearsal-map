package rehearsalmap

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class MainTest {
    @Test
    fun usageNamesEveryCommand() {
        val text = usage()
        COMMANDS.forEach { assertTrue(it in text, "usage is missing $it") }
    }

    @Test
    fun snapshotPathIsRepoRelative() {
        assertEquals("data/pro/snapshot.json", SNAPSHOT_PATH)
    }
}
