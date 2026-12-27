---
trigger: always_on
description: Enforces strict domain layer purity, Drizzle-only queries, deterministic time injection, and MVP negative constraints for HydraPace.
---

# Domain Isolation & Data Layer Rules

- `src/domain/` MUST remain 100% pure TypeScript:
  - Forbidden imports inside `src/domain/`: `react`, `react-native`, `expo*`, `drizzle-orm`, `better-sqlite3`, `@notifee/*`, `react-native-health*`, `react-native-purchases`, `zustand`, `fetch`, or `localStorage`.
  - Pass current time explicitly (`now: Date`) to all time-sensitive functions for deterministic Jest testing.
  - Maintain 100% coverage (statements, branches, functions, lines) across `src/domain/**/*.ts`.
- `src/data/` MUST use Drizzle ORM query builders exclusively (`select`, `insert`, `update`, `delete`, `eq`, `and`, `gte`, `lte`, `desc`, `asc`). Never interpolate variables into raw SQL strings.
- `src/store/` and `src/components/` MUST NOT duplicate beverage multiplier math, pacing window splits, bedtime cutoff guards, backoff rules, streak freeze math, or health sync deduplication. Always call `src/domain/`.
- Never introduce `any`, `@ts-ignore`, `@ts-expect-error`, ad SDKs, analytics trackers, user login/auth, or polling intervals (`setInterval` / `BackgroundFetch`) for reminder scheduling.
- Keep `src/native/` strictly isolated behind platform wrappers (`.ts` + `.web.ts`) so Web preview and Jest stay completely decoupled from iOS/Android native binaries.
