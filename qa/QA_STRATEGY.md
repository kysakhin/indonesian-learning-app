# QA Strategy — Indonesian Learning App

> **Stack:** pnpm + Turborepo monorepo · `apps/mobile` (Expo / React Native / NativeWind) · `apps/web` (Vite + React CMS) · `apps/tts-api` (Express + Google TTS) · `packages/shared` (TypeScript types) · Supabase (Postgres, Auth, Storage, RLS, RPCs)

---

## 1. Risk Areas

| Area | Risk | Location |
|---|---|---|
| **Streak / XP calculation** | Date arithmetic using device `new Date()` — wrong at midnight or on timezone mismatch | `apps/mobile/lib/progress.ts` |
| **Access gate race condition** | `verifyAccess` fires on every `AppState → active`; stale `accessAllowed = false` locks out valid users | `apps/mobile/app/_layout.tsx` |
| **Lesson session state leak** | State reset in `useEffect([id])` — XP refs can carry over if effect fires before unmount completes | `apps/mobile/app/(tabs)/lesson/[id].tsx` |
| **Question data normalisation** | `fill_in_blank_data` / `typing_data` arrive as arrays from Supabase joins; manual `[0]` indexing silently breaks on schema change | same file, lines 82–88 |
| **Dual FK pattern** | `deleteQuestion` only deletes lesson-side rows; grammar-side satellite orphans possible | `apps/web/src/lib/api.ts:150–171` |
| **`reorderItems` two-phase write** | Phase 1 (negatives) succeeds, Phase 2 fails → negative `order_number` values break all ordering queries | `apps/web/src/lib/api.ts:64–80` |
| **TTS API auth overhead** | `assertAdminFromBearerToken` creates fresh Supabase clients per request — no pooling | `apps/tts-api/src/index.ts:121–144` |
| **Audio player singleton** | `playerCache` is module-level; fast back-and-forth navigation can leave stale native players | `apps/mobile/lib/audio.ts` |
| **Silent progress loss** | `finishLesson` returns early (no error) when `userId` is null — student sees "complete" but nothing saves | `apps/mobile/app/(tabs)/lesson/[id].tsx:181` |
| **Shared types vs runtime** | All Supabase results are cast via `as any` — runtime shape can silently diverge from `packages/shared/types.ts` | everywhere |

---

## 2. Test Types & Where to Apply Them

### Unit Tests — pure logic, no I/O

| Target | Functions |
|---|---|
| `apps/mobile/lib/progress.ts` | `calculateCurrentStreak`, `calculateActiveDisplayStreak` |
| `apps/mobile/lib/appAccess.ts` | `parseAppAccessRpcPayload`, `accessDeniedMessage` |
| `apps/mobile/app/(tabs)/index.tsx` | `calculateUserLevel` (extract to own file first) |
| `apps/mobile/app/(tabs)/lesson/[id].tsx` | `getTriggerPoints` (extract to own file first) |
| `apps/tts-api/src/index.ts` | `sanitizeFilePart`, `resolveVoiceName`, `resolveRuntimeEnv` |
| `apps/web/src/lib/api.ts` | `unwrap` helper |

### Integration Tests — against local Supabase or mocked client

- `updateUserActivity` — full multi-table write chain (`users` + `user_streak_history`)
- `deleteQuestion` — cascaded auxiliary-data deletion per question type
- `reorderItems` — two-phase update correctness and partial-failure handling
- `generateTtsAudio` — fetch pipeline, auth header, error branches
- `assertAdminFromBearerToken` — 401 / 403 branches

### Component Tests — render + interaction

| Component | What to verify |
|---|---|
| `McqQuestion` | Option select → correct/wrong state → `onContinue` fires once |
| `ConstructSentenceQuestion` | Submit disabled until all words placed |
| `MatchPairsQuestion` | All pairs matched → continue enabled |
| `TypingQuestion` | Case-insensitive match; accepted alternatives pass |
| `AccessBlockedView` | Each `AppAccessReason` renders correct Dutch-friendly copy; zero emojis |
| Web `ProtectedRoute` | Redirects to `/login` when `session` is null |

### End-to-End Tests — real/staging environment, minimal set

1. Student login → complete lesson → XP reflected on home screen
2. Admin login → create MCQ question → generate TTS → audio URL persisted
3. Access-blocked student sees blocked screen; admin grants access → app unblocks on resume
4. Trial student with expired `access_ends_at` is denied entry

### Smoke Tests — every deploy, < 2 min

- `GET /health` on TTS API returns `{ ok: true }`
- Web CMS login page loads and authenticates
- `get_my_app_access` RPC returns a valid shape
- Mobile home screen renders after login (Maestro or manual checklist)

---

## 3. Recommended Tools

### `apps/mobile`

| Purpose | Tool | Reason |
|---|---|---|
| Unit + integration | **Jest** + `@testing-library/react-native` | Expo Jest preset already present in `babel.config.js`; RTL matches render model |
| E2E | **Maestro** | No Xcode build needed; YAML flows readable by a non-technical client; faster than Detox |
| Type checking | `tsc --noEmit` | Already in Turborepo lint pipeline |

### `apps/web`

| Purpose | Tool | Reason |
|---|---|---|
| Unit + component | **Vitest** + `@testing-library/react` | Same config as Vite; `vi.mock` works naturally with ES-module Supabase client |
| E2E | **Playwright** | First-class Vite integration; headless CI; screenshot diffs for 500 px CMS width |

### `apps/tts-api`

| Purpose | Tool | Reason |
|---|---|---|
| Unit + HTTP integration | **Vitest** + **supertest** | Consistent with web tooling; supertest hits the Express app without a live server |

---

## 4. CI/CD Strategy

```
Pre-commit (local, < 30 s)
  └─ pnpm lint + tsc --noEmit on changed packages

PR Check (GitHub Actions, < 5 min)
  ├─ turbo run lint
  ├─ Unit tests: Vitest (web, tts-api) + Jest (mobile)
  ├─ Component tests: RTL
  └─ tsc --noEmit all packages

Post-merge → Staging (< 15 min)
  ├─ All PR checks
  ├─ Integration tests (Supabase staging project)
  ├─ Playwright E2E — web CMS critical paths
  └─ Maestro smoke flow — mobile simulator

Post-deploy → Production smoke (< 2 min)
  ├─ curl TTS /health
  ├─ Playwright: login → dashboard on prod CMS
  └─ Supabase RPC callable check
```

**Prioritisation:**
- Fast (< 30 s): lint + tsc — every save/commit
- Medium (1–5 min): unit + component — block PR merge
- Slow (5–15 min): integration + E2E — run on merge to main
- Manual: EAS production build smoke — before major releases only

---

## 5. Folder Structure & Naming Conventions

```
apps/
  mobile/
    __tests__/
      unit/
        progress.test.ts
        appAccess.test.ts
        calculateUserLevel.test.ts
        getTriggerPoints.test.ts
      integration/
        updateUserActivity.test.ts
      components/
        McqQuestion.test.tsx
        MatchPairsQuestion.test.tsx
        TypingQuestion.test.tsx
        AccessBlockedView.test.tsx
    e2e/                          # Maestro YAML
      login_flow.yaml
      complete_lesson.yaml
      access_blocked.yaml

  web/
    src/
      __tests__/
        unit/
          api.unwrap.test.ts
          api.deleteQuestion.test.ts
          api.reorderItems.test.ts
        components/
          ProtectedRoute.test.tsx
          StudentsAccessPage.test.tsx
    e2e/                          # Playwright
      auth.spec.ts
      lesson_creation.spec.ts
      tts_generation.spec.ts

  tts-api/
    src/
      __tests__/
        unit/
          sanitizeFilePart.test.ts
          resolveVoiceName.test.ts
        integration/
          tts.route.test.ts

qa/
  QA_STRATEGY.md                  ← this file
  EXAMPLE_TESTS.md
```

**Naming rules:**
- `<subject>.test.ts(x)` for unit/integration
- `<flow>.spec.ts` for Playwright E2E
- `<flow>.yaml` for Maestro
- `describe('<FunctionOrComponent>')` → `it('<does what> when <condition>')`
- Mocks: `__mocks__/supabase.ts` at app root

---

## 6. Gaps & Edge Cases

1. **Timezone midnight bug** — `toDateOnly(new Date())` uses device local time. A UTC+0 user at 23:59 and a UTC+5:30 server disagree on "today". Mock `Date` to midnight boundaries.

2. **`onScrollToIndexFailed` silent retry** — `lessons/index.tsx` retries `scrollToIndex` in `setTimeout(500)`. If the list is still measuring on the second attempt, it also fails silently with no user feedback.

3. **Question normalisation `as any` cast** — If Supabase returns `typing_data` as an object (not array), `q.typing_data[0]` returns `undefined` silently. The `as any` cast hides this at compile time.

4. **Audio singleton across fast navigation** — If a student leaves a lesson and re-enters before `cleanupAudioCache()` resolves, `currentPlayer` can be in an indeterminate native state.

5. **`finishLesson` silent failure** — Returns early with no error when `userId` is null. Student sees "Lesson Complete!" but nothing is saved.

6. **`getNextLessonId` fetches entire curriculum** — Unbounded query on every lesson completion. Add pagination or a more targeted query before scale.

7. **`deleteQuestion` grammar orphans** — Does not clean up `grammar_question_id`-linked satellite rows. Add a test that creates a grammar question with MCQ options and verifies deletion removes all satellites.

8. **`upsertAllowedEmail` start-date staleness** — `access_starts_at` defaults to `now()` at call time, not at form-open time. If the admin spends 10 min on the form, the date is slightly stale.

9. **No rate limiting on TTS route** — A misconfigured save loop in the CMS could exhaust Google TTS quota. Add a per-user or per-IP limit.

10. **No runtime validation of Supabase responses** — All results are `as any` cast to typed objects. Consider adding Zod schema validation at the boundary in `api.ts` and `api.grammar.ts`.

---

## 7. Quality Metrics

| Metric | Target | How |
|---|---|---|
| Branch coverage — `lib/progress.ts` | 100% | Jest `--coverage` |
| Branch coverage — `lib/appAccess.ts` | 100% | same |
| Line coverage — mobile `lib/` | ≥ 85% | same |
| Line coverage — web `src/lib/` | ≥ 80% | Vitest `--coverage` |
| E2E pass rate on main branch | ≥ 98% | Playwright / Maestro CI reports |
| Flaky test rate | < 2% | Re-run the same suite 5× in CI |
| PR CI duration | < 5 min | GitHub Actions timing |
| TTS API p95 response time | < 4 s | Server logs |
| Emoji occurrences in UI copy | 0 | `grep` lint step in CI (see below) |

**Emoji-free lint check (add to CI):**

```bash
# Fail if non-ASCII characters appear in TSX/TS UI files
grep -rn --include="*.tsx" --include="*.ts" \
  $'[\x80-\xFF]' \
  apps/mobile/components apps/mobile/app apps/web/src \
  | grep -v "node_modules" | grep -v "__tests__" \
  && echo "FAIL: non-ASCII / emoji found in UI files" && exit 1 \
  || echo "OK: no emoji found"
```

---

## 8. Example Tests

See [`EXAMPLE_TESTS.md`](./EXAMPLE_TESTS.md) for runnable examples covering:
1. `calculateCurrentStreak` + `calculateActiveDisplayStreak` — all boundary cases
2. `parseAppAccessRpcPayload` — every access reason and malformed input
3. Lesson session XP + state reset — component-level with mocked Supabase
