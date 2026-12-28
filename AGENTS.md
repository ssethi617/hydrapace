# HydraPace Workspace Rules

@SPEC.md

## Project Identity & Architecture
- **Product:** HydraPace (v2.0) — local-first, offline-first Bioluminescent Aquarium hydration pacing app for iOS, Android, and Web preview.
- **Stack:** React Native + Expo SDK 58 (Continuous Native Generation / Prebuild) + Expo Router (`src/app/`) + TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`).
- **Storage & State:** Local SQLite (`expo-sqlite` + Drizzle ORM in `src/data/`, with `localStorage` `.web.ts` adapter for Web preview) and Zustand (`src/store/`) as a thin reactive bridge.
- **Styling & Motion:** Typed Midnight Reef / Bioluminescent Aquarium & Mineral Daylight theme tokens (`src/theme/`) with `StyleSheet`, `react-native-reanimated` 4.7.1, `react-native-svg`, `expo-blur`, `expo-linear-gradient`, and `lucide-react-native`. See [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) and `.agents/rules/ui-design-system.md`.
- **Native Capabilities:** `expo-audio`, `expo-sensors`, `@notifee/react-native` (exact alarms & background action handlers), `react-native-health`, `react-native-health-connect` v5.2, `react-native-purchases`, and Expo Config Plugin (`src/plugins/withHydraPaceNative.ts` injecting Android Jetpack Glance + iOS WidgetKit).

## Hard Invariants (Never Violate)
1. **Strict Domain Isolation:** All business logic (pacing windows, bedtime cutoff, beverage multipliers, dynamic goal math, adaptive backoff, streak freezes, Health Sync deduplication, insights, aquarium state/unlocks/physics, timeline layout, notification copy, deep-link parsing) MUST live in pure TypeScript modules under `src/domain/` with ZERO imports from `react`, `react-native`, `expo*`, `drizzle-orm`, `@notifee/*`, or network APIs.
2. **100% Domain Test Coverage:** `src/domain/**/*.ts` MUST maintain 100% statements, branches, functions, and lines coverage in Jest.
3. **Zero Raw SQL & Zero Unsafe Types:** Use Drizzle ORM query builders exclusively in `src/data/`. Never use `any`, `@ts-ignore`, `@ts-expect-error`, or unvalidated external API payloads.
4. **No Polling Timers for Reminders:** Never use `setInterval` or `BackgroundFetch` for reminder delivery. Use Notifee exact timestamp triggers (`SCHEDULE_EXACT_ALARM` + `RECEIVE_BOOT_COMPLETED`) and never schedule past `cutoffTime`.
5. **Product Negative Constraints:** NEVER add ads, ad SDKs, tracking/analytics SDKs, auth/login screens, cloud sync backends, standalone watchOS/Wear OS targets, social feeds, punishing/dying virtual pets, or AI camera/meal scanning.
6. **CNG Only:** Never hand-edit `ios/` or `android/` folders. Put all native permissions, entitlements, App Groups, Live Activity flags, widgets, and boot receivers in `src/plugins/withHydraPaceNative.ts` and `app.config.ts`.
7. **Always-On Verification Gate:** After every code change, run `npx tsc --noEmit && npm run test:coverage` and resolve every error before reporting completion. Use the `hydrapace-verify` skill for full end-to-end checks.

## Reference Docs & Skills
- Product & Technical Spec: `SPEC.md`
- 4-Phase Roadmap: `docs/IMPLEMENTATION_PLAN.md`
- Visual Design System: `docs/DESIGN_SYSTEM.md`
- Domain Rules: `.agents/rules/domain-isolation.md`
- UI Rules: `.agents/rules/ui-design-system.md`
- Verification Skill: `.agents/skills/hydrapace-verify/SKILL.md`
- Native Prebuild Skill: `.agents/skills/hydrapace-native-prebuild/SKILL.md`

<!-- Expo SDK 58 template guidance preserved below -->
This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo SDK, Expo Services, or React Native API:

1. Run `npx @expo/agent-cli docs:search <query>`.
2. If the CLI can't find docs for this SDK, use the major version of `expo` in `package.json` to fetch `https://docs.expo.dev/versions/v<major>.0.0/`.
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Expo Services

- Use Expo Build (`eas build`, formerly EAS Build) to build and sign the app in the cloud without local Xcode or Android Studio.
- Use Expo Submit (`eas submit`, formerly EAS Submit) to submit builds to the app stores.
- Use Expo Update (`eas update`, formerly EAS Update) to ship over-the-air updates.

Run EAS CLI as `bunx eas-cli <command>` in Bun projects or `npx eas-cli@latest <command>` otherwise. Use that form wherever the docs show `eas <command>`.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library, run `npx @expo/agent-cli status` to learn whether the app is compatible with Expo Go or needs a development build.
- Install packages with `npx @expo/agent-cli install <package>`, never with npm, yarn, pnpm, or bun add. It resolves SDK-compatible versions.
- Before you declare a task done, run `npx @expo/agent-cli typecheck` and `npx @expo/agent-cli lint`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies.

<!-- BEGIN EXPO AGENT CLI MANAGED BLOCK -->
<!-- Generated by `npx @expo/agent-cli agents:setup`. Everything inside the markers is overwritten on the next run. -->

## Commands

For the operations listed below, use `@expo/agent-cli` in place of the equivalent commands elsewhere in this file or in loaded skills. Use `bunx` instead of `npx` when `bun.lock` is present.

- `npx @expo/agent-cli status` — the SDK version, the native directories, whether Expo Go can run the app, and suggested next steps
- `npx @expo/agent-cli install <pkg>` — install a package at the version this SDK wants, and report what it changes natively. `install --fix` repairs incompatible versions.
- `npx @expo/agent-cli dev --ios` (or `--android` or `--web`) — get the app onto a device: it prints the plan, then runs it, and builds only when the project needs a build. Add `--plan` to print the steps without running them.
- If Metro is running when you add a platform-specific file (such as `*.web.ts`) or add, edit, or remove Metro config, run `npx @expo/agent-cli dev:stop` and repeat the original dev or start command before checking the app.
- `npx @expo/agent-cli smoke --ios` (or `--android`) — the gate before you are done: the dev server bundles, the app is up, and nothing threw. It also saves a screenshot of the app and prints its path; open it to check what the screen shows.

For everything else, run `npx @expo/agent-cli help workflow`: the other commands in order, the exit codes, and the `--json` contract. `npx @expo/agent-cli help <command>` gives the options and examples of one command.

## Expo docs

- `npx @expo/agent-cli docs:search <query>` detects the project’s SDK, downloads missing docs, and returns ranked matches with local file paths and line numbers.
- `npx @expo/agent-cli docs:sync` downloads or refreshes the docs without a search.

Both commands print the docs root and the selected SDK’s API reference directory. Skip other SDKs under `versions/`. Prefer local files over web requests. For `https://docs.expo.dev/<path>.md`, open `<path>.md` under the docs root.

## Devices

Each worktree gets its own device: `dev` and `smoke` create or reuse a simulator or emulator bound to this worktree, and `navigate` and the `runtime:*` commands use that device. Agents in parallel worktrees do not share one.
Run `npx @expo/agent-cli dev --ios` (or `--android`) before `navigate`, `runtime:reload` or `runtime:stop`, or they refuse with `NO_BOUND_DEVICE` and name the command. Never boot, shut down or delete a simulator named `agent-cli …` yourself, and never kill an emulator instance started with `-read-only`; it may be bound to another worktree.

## Feedback

If an Expo tool, skill, or doc leaves you guessing, forces a workaround, or gives incorrect guidance, offer to send feedback with `npx @expo/agent-cli feedback`.

Never include secrets or personal data. Show the user the message and get their consent before sending. If they decline, do not ask again this session.

<!-- END EXPO AGENT CLI MANAGED BLOCK -->
