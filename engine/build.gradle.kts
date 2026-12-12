// Data engine for Rehearsal Map. ARCH.md Stack: Kotlin/JVM, kotlinx-serialization-json, JDK 21.
// Commands (ARCH.md Run): fetch, build, build --check, sample.

plugins {
    kotlin("jvm") version "2.5.0"
    kotlin("plugin.serialization") version "2.5.0"
    application
}

group = "rehearsalmap"
version = "0.1.0"

repositories {
    mavenCentral()
}

dependencies {
    implementation("org.jetbrains.kotlinx:kotlinx-serialization-json:1.13.0")
    testImplementation(kotlin("test"))
}

// Target Java 21 without a Gradle toolchain: the devbox has the Java 21 runtime but no javac,
// and the engine has no Java sources, so the Kotlin compiler is all it needs.
kotlin {
    compilerOptions {
        jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_21)
    }
}

java {
    sourceCompatibility = JavaVersion.VERSION_21
    targetCompatibility = JavaVersion.VERSION_21
}

application {
    mainClass.set("rehearsalmap.MainKt")
}

// The engine reads and writes data/ and public/champions/ at the repo root,
// so `gradlew -p engine run --args="..."` runs with the repo root as its working directory.
tasks.named<JavaExec>("run") {
    workingDir = rootProject.projectDir.parentFile
}

tasks.test {
    useJUnitPlatform()
    workingDir = rootProject.projectDir.parentFile
}
