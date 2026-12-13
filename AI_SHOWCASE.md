# How Rehearsal Map was built with AI agents and IntelliJ IDEA

This file is my entry for the Best AI-Powered Workflow Story bonus. It describes how Claude Code agents built Rehearsal Map and how the open-source build of IntelliJ IDEA checked their work. Every number in it comes from the repo, the CI history or the pipeline's state log.

AI tools were used to build this project. Claude Code agents by Anthropic, running in a pipeline I set up, did the research, the product plan, the code, the tests, the deploy and the first draft of the project writeup. I set the rules the agents worked under, for example that the build uses no sponsor account when an account-free tool meets the same rule. Rehearsal Map itself calls no AI model.

## The pipeline

The pipeline runs one Claude Code agent per role, and each role has a written runbook and a check script that decides whether its work passes. On 2026-12-12 it went through these stages in order:

1. Intake: one agent read the hackathon rules and another picked the target prize, Best of Category 2.
2. Research: three agents ran in parallel on the market, design references and past winners. The market research found about 50 Devpost entries and 91 GitHub repos building draft boards from official matches, and none that read a team's own scrim sheet, so the product went there.
3. Product: one agent wrote the product spec and the architecture, including the IntelliJ IDEA steps in `test.sh`.
4. Scaffold: one agent set up the repo, the Kotlin engine, the `.idea` folder and CI.
5. Build: a backend agent and a frontend agent worked on their own branches, and an integrator agent merged them into `main` and ran the demo story as Playwright tests.
6. Quality: a QA agent and a design audit agent tested a local run of `main`.
7. Ship: a deploy agent, a writing agent and a demo agent.

The quality stage failed twice before it passed. The first design audit failed 5 hard rules (two axe accessibility faults, layout shift on two screens, and labels in the champion detail panel that sat far below their numbers), and the second failed 1 (the theme toggle on phones moved 84 pixels while data loaded). Each time the build stage ran again with the audit's findings, and the third quality run passed all 22 checklist items. Up to that point the agents had used 4.63 agent hours.

## Where IntelliJ IDEA sits

The agents work from a shell, so they use IntelliJ IDEA through its command line. The scaffolder unpacked the open-source build 2026.3.1 from the intellij-community GitHub releases, which needs no account. `test.sh` runs it in two of its six steps:

- `idea.sh inspect` on the whole repo with the committed profile `.idea/inspectionProfiles/RehearsalMap.xml`. The step fails on any result with severity ERROR and prints the count per severity. The profile turns on the Kotlin inspections and the JSON, YAML, Markdown and shell inspections the open-source build has.
- `idea.sh format -r -dry` with the committed code style `.idea/codeStyles/Project.xml`. The step fails when a file is not formatted.

GitHub Actions runs the same `test.sh` on every push to every branch, with a cached copy of the same IntelliJ IDEA build. Of the 23 runs so far, 18 passed. The 5 failures were on the backend and frontend branches during the build, and every run on `main` passed.

The `.idea` folder is committed: the Gradle link to `engine/`, the inspection profile, the code style and run configurations for the three engine commands (Engine fetch, Engine build and Engine sample).

## What the IntelliJ IDEA checks changed

The open-source build has no JavaScript or TypeScript plugin. On a Next.js app alone, it would inspect only configuration and text files. So the product agent put the data engine in Kotlin, which the build inspects in full, and the opponent boards and the forecast on the map come from that engine.

Three engine commits came straight from the IntelliJ IDEA checks. `291d11e` applied the project code style to the engine sources after the format step failed. `69d1663` cleared inspection warnings and grammar findings in 7 engine files. `1177f12` reworded a comment the grammar inspection flagged.

The scaffolder also used a headless inspection to settle a version question. IntelliJ IDEA 2026.3.1 bundles Kotlin 2.4.10, and the engine uses Kotlin 2.5.0. The inspection with 2.5.0 reported no version problem and no error, so the engine kept 2.5.0. A second test, with an unresolved reference in the code, showed that the inspection does not report Kotlin compile errors, which is why `test.sh` runs the Gradle tests before it.

## Problems along the way

- IntelliJ IDEA rejected the system Java 21 runtime as the Gradle JDK, so the scaffolder installed a portable Temurin JDK 21 next to it, without sudo.
- The format step failed on every file in `.idea` until the project code style matched the way IntelliJ IDEA writes its own XML.
- Layout shift failed two design audits because it only showed with slow API responses. After the second failure, the integrator added 8 Playwright tests that hold every API request back by 1.5 seconds and fail when the layout shift is above 0, so the next agent does not need an audit to find it.
- The research stage stopped once, because its parent agent started three agents in the background and ended its turn, and the runner stopped them before they wrote their reports. A repair agent added a rule to this workspace that agents run in the foreground.
- The first deploy check failed on the analytics tag, because `next/script` added it only on the client. The deploy agent changed it to a plain `<script defer>` in `<head>`.

## What I did

I set up the pipeline and the rules it follows. One of those rules decided the JetBrains tool: a sponsor account is never needed when an account-free way meets the same rule. The hackathon asks for at least one JetBrains tool and accepts any version, so the pipeline used the open-source IntelliJ IDEA build. JetBrains Air and Junie were not used, because the setup for them needs a login to my JetBrains account, and the coding agents were Claude Code. The same rule picked the public Leaguepedia data over GRID, which would have needed a login-gated site. The pipeline leaves only steps that need my login, account, money, voice or face to me, for example submitting this entry on Devpost.

## Run the checks yourself

```
./test.sh
```

It needs `IDEA_HOME` (the unpacked IntelliJ IDEA 2026.3.1 open-source build) and `JAVA_HOME` (a full JDK 21). The README has the details.
