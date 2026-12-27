---
name: hydrapace-verify
description: >-
  Use this skill to run HydraPace's full verification gate after code changes:
  TypeScript strict type checking, Jest unit tests with 100% src/domain coverage,
  layer-isolation and negative-constraint audits, Drizzle migration checks,
  and web preview smoke verification.
---

# HydraPace Verification Gate

Run these checks in order before marking any phase or task complete.

## Steps

1. **TypeScript Strict Check**
   ```bash
   npx tsc --noEmit
   ```
   Must exit `0` with zero errors.

2. **Jest Suite + 100% Domain Coverage**
   ```bash
   npm run test:coverage
   ```
   Confirm all test suites pass and `src/domain/**/*.ts` hits 100% statements, branches, functions, and lines.

3. **Architecture & Negative-Constraint Audit**
   Verify:
   - Zero forbidden imports in `src/domain/` (`react`, `react-native`, `expo`, `drizzle-orm`, `better-sqlite3`, `@notifee`, `react-native-health`, `react-native-purchases`, `zustand`).
   - Zero `any`, `@ts-ignore`, or `@ts-expect-error` across `src/`.
   - Zero raw SQL template interpolation in `src/data/`.
   - Zero `setInterval` / `BackgroundFetch` reminder scheduling in `src/native/` or `src/store/`.

   ```bash
   ! rg -n "from ['\"](react|react-native|expo|drizzle-orm|better-sqlite3|@notifee|zustand)" src/domain
   ! rg -n "(: any\b|as any\b|@ts-ignore|@ts-expect-error)" src
   ! rg -n "setInterval\(|BackgroundFetch" src/native src/store
   ```

4. **Drizzle Schema & Migration Drift Check** (whenever `src/data/schema.ts` changes)
   ```bash
   npm run db:generate
   ```

5. **Expo Web Preview Smoke Check** (when UI, styling, or navigation changes)
   Start `npx expo start --web --port 8081` and confirm onboarding -> first log -> undo -> back-dated coffee log -> history 7D/30D -> settings dark mode all render with zero console or uncaught page errors.
