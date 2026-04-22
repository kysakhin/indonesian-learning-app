# Indonesian learning app — agent context

Client project: a Duolingo-style app focused **only on Indonesian**, aimed at Dutch-speaking learners (simple, low-stress UX). You are working in the real repo; prefer reading code and `supabase/schema.new.sql` over guessing.

**Primary product:** the **mobile** app (`apps/mobile`). **`apps/web`** is a **custom CMS** for the client to manage content; its layout and components should stay **as close as reasonably possible** to the mobile student UI so editing feels familiar.

**CMS “phone” width:** at least one important screen uses a **fixed width of 500px** to approximate a phone viewport while keeping enough horizontal room for forms (not literal device width; intentional tradeoff).

**Client and UX:** the client is **non-technical**. Favor **plain language, obvious flows, minimal chrome, and the smallest number of steps** that still work. **Do not add complexity** (nested panels, dense dashboards, clever abstractions) unless the codebase already demands it. **Never use emojis** in user-facing UI, labels, empty states, or success/error copy for this project.

## Monorepo

- **Package manager:** pnpm; **orchestration:** Turborepo (`turbo run dev`, `build`, `lint`).
- **`apps/web`:** CMS / admin (Vite + React + TypeScript). Talks to Supabase; can call the TTS service with a Supabase bearer token (see `apps/web/README.md` for `VITE_TTS_API_URL`).
- **`apps/mobile`:** Student-facing app (Expo, file-based routing under `app/`).
- **`apps/tts-api`:** Separate TTS API used by the web admin for audio generation.
- **`packages/shared`:** Shared code/types where applicable.

## Backend

- **Supabase:** Postgres, Auth, Storage. RLS and triggers may exist outside the schema dump; check `supabase/migrations` when behavior matters.

## Database schema (source of truth)

**Treat `supabase/schema.new.sql` as the canonical description of tables and columns.** It is labeled as context-only (not necessarily runnable as-is); use it to understand entities and relationships.

At a glance, the data model includes:

- **Content tree:** `levels` → `sections` → `lessons` → `questions`.
- **Grammar track (parallel):** `grammar_topics` → `grammar_questions` (same `question_type` enum as lesson questions: `mcq`, `fill_in_blank`, `construct_sentence`, `typing`, `match_pairs`).
- **Per-type payloads:** `mcq_options`, `fill_in_blank_data`, `construct_sentence_word_bank`, `typing_data`, `match_pairs_data` — rows can belong to either a lesson `question_id` or a `grammar_question_id` (dual FK pattern in the dump).
- **Users & access:** `users` (profile + gamification fields, `is_admin`, links to `auth.users`), `allowed_emails` (whitelist with optional access window, trial flag, revocation).
- **Progress:** `user_lesson_progress`, `user_grammar_progress`, `user_question_attempts`, `user_streak_history`.

When the schema dump and app code disagree, **trust migrations + app** for runtime behavior, but **use `schema.new.sql` for high-level structure** unless you are fixing a deliberate mismatch.

## Product notes (non-exhaustive)

- Question types and CMS flows live under `apps/web/src/pages/questions/` and `apps/web/src/pages/grammar/` (and related components).
- Images/crops and extra fields (e.g. on MCQ or grammar questions) appear in the schema; follow existing components when extending UI.

## What this file does *not* try to cover

Agents should still **read the code** for routing, auth gates, RLS policies, edge functions, env vars, and exact validation. This file is orientation and product constraints, not a full spec.
