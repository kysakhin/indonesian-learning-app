# Interview Prep: Indonesian Learning App

This project is a monorepo for an Indonesian learning product aimed at Dutch-speaking learners. The main product is the Expo mobile app in `apps/mobile`; the Vite web app in `apps/web` is a custom CMS for the client to manage lessons, grammar topics, questions, images, audio, and student access.

The best interview framing is: "I built a client-facing language learning platform with a React Native student app, a React CMS for content management, Supabase for auth/data/storage, and a small TTS service for Indonesian audio generation."

## 1-Minute Pitch

"This is a Duolingo-style Indonesian learning app for Dutch speakers. The student app is built with Expo and React Native, with file-based routing through Expo Router and a simple tab layout for Home, Lessons, Quiz, Grammar, and Profile. The backend is Supabase: Postgres stores the course tree, question data, user progress, access entitlements, and streak history; Supabase Auth handles login; Storage holds images and generated or recorded audio.

There is also a custom CMS built with Vite, React, and TypeScript. The CMS lets a non-technical client create levels, sections, lessons, grammar topics, and five question types. It intentionally mirrors parts of the mobile UI so editing feels familiar. For audio, the CMS calls a separate Express TTS API that validates the admin's Supabase bearer token, generates Indonesian speech with Google Cloud Text-to-Speech, uploads the MP3 to Supabase Storage, and returns a public URL."

## High-Level Architecture

```text
indonesian-learning-app
  apps/mobile     Expo / React Native student app
  apps/web        Vite / React CMS for admins
  apps/tts-api    Express service for Google TTS generation
  packages/shared Shared TypeScript contracts
  supabase        Schema context and migrations
```

Main runtime dependencies:

- Mobile: Expo Router, React Native, NativeWind, Supabase JS, Expo Audio, React Native SVG.
- Web CMS: React Router, Supabase JS, TipTap rich text editor, DOMPurify, React Image Crop, Recharts.
- TTS API: Express, Google Cloud Text-to-Speech, Supabase service-role client.
- Shared: TypeScript interfaces for curriculum entities, question payloads, users, access results, and TTS contracts.

## Product Model

The product has two learning tracks:

- Lesson track: `levels -> sections -> lessons -> questions`
- Grammar track: `grammar_topics -> grammar_questions`

Both tracks reuse the same five question types:

- `mcq`
- `fill_in_blank`
- `construct_sentence`
- `typing`
- `match_pairs`

The schema uses satellite tables for type-specific payloads:

- `mcq_options`
- `fill_in_blank_data`
- `construct_sentence_word_bank`
- `typing_data`
- `match_pairs_data`

Those satellite tables can attach either to a lesson question through `question_id` or to a grammar question through `grammar_question_id`. That dual foreign-key pattern lets the app reuse the same question UI and CMS forms for both learning tracks.

## Mobile App Flow

Entry point:

- `apps/mobile/app/_layout.tsx` wraps the app in `AuthProvider`.
- It checks Supabase session state.
- If signed out, it routes to `/(auth)/login`.
- If signed in, it calls the `get_my_app_access` RPC.
- If the user is not allowed, it renders `AccessBlockedView`.
- If allowed, it routes into `/(tabs)`.

Tabs:

- Home: user greeting, level progress, streak, XP, and learning CTAs.
- Lessons: ordered curriculum browser with suggested current lesson.
- Quiz: level/lesson practice entry points.
- Grammar: grammar topic list and topic detail pages.
- Profile: account/progress area.

Lesson session:

- `apps/mobile/app/(tabs)/lesson/[id].tsx`
- Loads all questions for a lesson with their satellite data.
- Normalizes one-to-one Supabase joins like `fill_in_blank_data` and `typing_data`, because Supabase can return them as arrays.
- Renders the correct question component based on `question_type`.
- Awards 10 XP per correct question.
- Upserts `user_lesson_progress`.
- Updates total XP, streak, daily history, and `last_lesson_id` through `updateUserActivity`.

Grammar session:

- `apps/mobile/app/(tabs)/grammar/practice/[topicId].tsx`
- Uses the same question components as lessons.
- Saves to `user_grammar_progress`.
- Marks a grammar topic completed if the learner gets at least 25% correct.
- Updates total XP, streak history, and `last_grammar_topic_id`.

## CMS Flow

The CMS is in `apps/web`.

Routing is defined in `apps/web/src/App.tsx`:

- `/login`
- `/` dashboard
- `/students` access management
- `/stats` admin stats
- `/levels`, `/lessons/:lessonId`, `/questions/new`, `/questions/:id/edit`
- `/grammar`, `/grammar/:topicId`, `/grammar/:topicId/questions/new`, `/grammar/questions/:id/edit`

Admin auth:

- `apps/web/src/context/AuthContext.tsx` loads the Supabase session and `users` row.
- `ProtectedRoute` blocks unauthenticated users.
- It also blocks signed-in users unless `users.is_admin` is true.

CMS API layer:

- `apps/web/src/lib/api.ts` handles lesson-track CRUD.
- `apps/web/src/lib/api.grammar.ts` handles grammar-track CRUD.
- Both use Supabase directly from the browser, relying on Supabase Auth and RLS.
- Question deletion manually removes satellite rows first because the schema does not rely on automatic cascade for every path.

## Access Control

There are two related access systems:

- Admin access: CMS routes require `users.is_admin = true`.
- Student access: mobile app requires the user's email to be present and currently valid in `allowed_emails`.

The important migration is `supabase/migrations/07_apr-19_app_access_entitlements.sql`.

It adds:

- `access_starts_at`
- `access_ends_at`
- `is_trial`
- `revoked_at`
- email normalization
- updated `handle_new_user`
- `get_my_app_access()` RPC
- admin-only RLS policies for `allowed_emails`

Interview explanation:

"I used a whitelist/entitlement model because this is a client-managed learning product, not a public self-serve app. Users can sign up only if their normalized email is allowed. The mobile app also re-checks access when it becomes active, so revoked or expired access is reflected without requiring a reinstall or app update."

## Progress, XP, and Streaks

Progress lives in several places:

- `user_lesson_progress`: lesson status and best XP for that lesson.
- `user_grammar_progress`: grammar topic status and best XP for that topic.
- `users.total_xp`: aggregate XP.
- `users.current_streak`, `users.longest_streak`, `users.last_activity_date`: streak summary.
- `user_streak_history`: one row per user per active day.

The main helper is `apps/mobile/lib/progress.ts`.

Key behavior:

- If the last activity date is today, the streak stays the same.
- If the last activity date was yesterday, the streak increments.
- Otherwise, the streak resets to 1 after new activity.
- Display streak returns 0 if the stored streak is stale.

Good interview caveat:

"The current implementation uses client-side `new Date()` for date boundaries. That is simple for v1, but for a production global audience I would move streak date calculations server-side or standardize them around a user timezone to avoid midnight edge cases."

## Audio And TTS

The app supports generated and recorded audio.

Generated TTS flow:

1. Admin clicks a speech generation control in the CMS.
2. CMS reads `VITE_TTS_API_URL`.
3. CMS sends a POST request to `/tts/generate` with the Supabase access token.
4. TTS API validates that token with Supabase Auth.
5. TTS API checks the user's `is_admin` flag using a service-role Supabase client.
6. Google Cloud Text-to-Speech generates Indonesian MP3 audio.
7. The service uploads the file to the `question-audio` bucket.
8. CMS stores the returned public URL in the relevant question satellite row.

Why this service exists:

- Google credentials and Supabase service-role keys must not be exposed in the browser.
- Admin authorization is enforced server-side.
- The CMS stays simple and only receives a final audio URL.

## Question Types

MCQ:

- Main row: `questions` or `grammar_questions`
- Payload: `mcq_options`
- Mobile component: `McqQuestion`
- Usually answer selection from multiple options, with support for text, image, and audio.

Fill in blank:

- Payload: `fill_in_blank_data`
- Stores the correct answer, accepted alternatives, and optional audio URL.

Construct sentence:

- Payload: `construct_sentence_word_bank`
- Learner arranges words in the correct order.
- Supports distractor words and per-word audio.

Typing:

- Payload: `typing_data`
- Learner types the Indonesian answer.
- Supports accepted alternatives and audio.

Match pairs:

- Payload: `match_pairs_data`
- Learner matches Dutch words to Indonesian words.
- Supports Indonesian audio and optional images/crops.

## React Native vs React Talking Points

Useful comparison:

- React concepts are the same: components, state, effects, props, conditional rendering, hooks.
- Routing differs: Expo Router maps files under `app/` to routes, similar in spirit to file-based web frameworks.
- Styling differs: this app uses NativeWind classes that compile to React Native styles.
- DOM elements are replaced by native primitives like `View`, `Text`, `TouchableOpacity`, `FlatList`, and `ScrollView`.
- Browser APIs are not always available; audio, storage, navigation, and platform behavior go through Expo/React Native libraries.
- Layout is Flexbox-based, but text and scrolling behavior need mobile-specific care.

Good answer:

"I was already comfortable with React, so the learning curve was mostly around React Native primitives, Expo Router, mobile navigation, platform constraints, and using Expo modules for native capabilities like audio. I treated it as React with a different rendering target and spent extra time reading the existing app patterns."

## Strong Interview Answers

### Why did you choose Supabase?

"Supabase fit the scope well because the project needed auth, relational content modeling, file storage, and row-level security without building a full custom backend. The curriculum data is relational, so Postgres was a good fit. The CMS can use Supabase directly with authenticated users and RLS, while the TTS service uses a service-role key only on the server."

### How would you explain the database design?

"The core is a curriculum hierarchy: levels contain sections, sections contain lessons, and lessons contain questions. Grammar is parallel because grammar topics are not always tied to a specific lesson. The app supports five question types, so I kept the shared fields in `questions`/`grammar_questions` and moved type-specific data into satellite tables. That avoids a giant nullable question table and keeps each question type easier to validate."

### What is the most interesting technical challenge?

"Reusing question behavior across lesson and grammar flows was one of the interesting parts. Lesson questions and grammar questions have different parent tables and different progress tables, but the learner interaction is the same. The solution was to keep shared question type contracts and shared mobile question components, while separating the data-fetching and progress-saving logic."

### How does access control work?

"There are two levels. The CMS is admin-only via `users.is_admin`. The student app uses an email entitlement table called `allowed_emails`, with start date, end date, trial flag, and revocation. New users are created through a database trigger only if their normalized email is allowed. The app also calls `get_my_app_access` after login and when the app resumes."

### How does the app save progress?

"When a lesson finishes, the app upserts the user's lesson progress with completed status and best XP. Then it calls a shared helper to update total XP, current streak, longest streak, daily streak history, and the pointer to the next lesson. Grammar does the same idea but writes to `user_grammar_progress` and tracks the next grammar topic."

### What would you improve next?

"I would add a proper test suite around the highest-risk paths: progress/streak date logic, access gating, question normalization, and CMS create/edit flows. I would also move more progress updates into database RPCs so multi-table changes are transactional, and I would add runtime validation at the Supabase boundary to reduce reliance on `as any` casts."

### How would you make it scale?

"For v1, screens refetch on focus, which is simple and predictable. If usage grows, I would add TanStack Query or a similar cache layer, use targeted queries instead of fetching the full curriculum for next-lesson calculation, and move more derived data into RPCs or views. I would also add rate limiting around TTS generation to protect Google quota."

### How do you handle being asked about vibe-coding?

You do not need to hide it, but frame it professionally:

"I used AI heavily to speed up implementation, especially because the React Native surface area was newer to me. I still own the architecture and debugging: I read the generated code, checked it against the schema, tested flows manually, and iterated when app behavior did not match the product needs. Preparing for this interview, I went back through the system to make sure I can explain the tradeoffs and not just the final output."

## Files Worth Reviewing Before The Interview

- `AGENTS.md`: product constraints and repo context.
- `supabase/schema.new.sql`: current high-level data model.
- `supabase/migrations/07_apr-19_app_access_entitlements.sql`: app access and whitelist logic.
- `apps/mobile/app/_layout.tsx`: mobile auth/access gate.
- `apps/mobile/app/(tabs)/lesson/[id].tsx`: lesson session flow.
- `apps/mobile/app/(tabs)/grammar/practice/[topicId].tsx`: grammar practice flow.
- `apps/mobile/lib/progress.ts`: XP/streak update logic.
- `apps/web/src/App.tsx`: CMS routing.
- `apps/web/src/lib/api.ts`: lesson CMS data operations.
- `apps/web/src/lib/api.grammar.ts`: grammar CMS data operations.
- `apps/tts-api/src/index.ts`: TTS service and server-side admin check.
- `packages/shared/src/types.ts`: shared contracts.

## Weak Spots To Be Honest About

These are not failures; they are good engineering judgment if you can discuss them clearly.

- Some Supabase responses are cast with `as any`; runtime validation would be safer.
- Some multi-table progress updates happen client-side; database RPCs would make them more transactional.
- Streak date math uses client dates; server-side date handling would be more reliable.
- The app refetches on focus for v1 simplicity; caching would improve performance later.
- TTS generation should eventually have rate limiting and better quota protection.
- The existing QA docs identify useful test targets, but automated coverage is not yet complete.

## Questions You Should Be Ready For

1. What problem does the app solve for the client?
2. Why is there both a mobile app and a web app?
3. How is the curriculum represented in the database?
4. Why did you use satellite tables for question types?
5. How do lesson questions and grammar questions share behavior?
6. How does the CMS prevent non-admin access?
7. How does student access revocation work?
8. What happens when a user completes a lesson?
9. How are XP and streaks calculated?
10. How is audio generated and stored?
11. What are the biggest risks in the current implementation?
12. What would you test first?
13. What would you refactor if you had another sprint?
14. What React Native concepts were different from web React?
15. How did you use AI responsibly while building it?

