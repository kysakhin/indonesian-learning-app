# TTS API Service

Node.js service for generating Indonesian pronunciation audio using Google Cloud TTS, uploading MP3 files to Supabase Storage, and returning public URLs.

## Endpoints

- GET /health
- POST /tts/generate

Request body:

{
  "text": "selamat pagi",
  "languageCode": "id-ID",
  "speakingRate": 0.9
}

Response body:

{
  "audioUrl": "https://...",
  "path": "question-audio/tts-<sha256 of text, language, voice, speed>.mp3"
}

## Limits

- Text over 300 characters is rejected with 400.
- Each admin can make 20 requests a minute and 300 a day (429 after that). Calls are logged in the `tts_requests` table (migration 14).
- The same text, language, voice and speed always map to the same file, so existing audio is returned without calling Google again (and without counting toward the limit).

## Auth

Requires Authorization: Bearer <supabase_access_token>.
Only users with users.is_admin = true are allowed.

## Environment Variables

- PORT=8787
- ENV=development (development, production, or prod)
- CORS_ORIGINS=http://localhost:5173
- SUPABASE_URL=...
- SUPABASE_ANON_KEY=...
- SUPABASE_SERVICE_ROLE_KEY=...
- SUPABASE_AUDIO_BUCKET=question-audio

Env file loading:

- ENV=development loads .env.development, .env.dev, then .env
- ENV=production or ENV=prod loads .env.production, .env.prod, then .env
- Existing shell env vars are not overridden by file values

Voice behavior:

- Default voice is **Google Cloud Chirp 3 HD** with the **Aoede** persona: `id-ID-Chirp3-HD-Aoede` (and the same suffix for other `languageCode` values, for example `nl-NL-Chirp3-HD-Aoede`).
- Override the full voice resource name with `GOOGLE_TTS_VOICE_NAME` (optional), or override only the Chirp3 suffix (default `Aoede`) with `GOOGLE_TTS_CHIRP3_VOICE_SUFFIX`.

Google credentials (choose one):

- GOOGLE_SERVICE_ACCOUNT_KEY_JSON={...full JSON...}
- GOOGLE_SERVICE_ACCOUNT_KEY_B64=<base64 encoded service account JSON>
- or GOOGLE_APPLICATION_CREDENTIALS pointing to key file path

Example for embedding the whole key JSON in env:

- GOOGLE_SERVICE_ACCOUNT_KEY_JSON={"type":"service_account","project_id":"...","private_key_id":"...","private_key":"-----BEGIN PRIVATE KEY-----\\n...\\n-----END PRIVATE KEY-----\\n","client_email":"...","client_id":"..."}

## Run

From repo root:

- pnpm dev:tts
- pnpm build:tts

## Local Debug Script (save MP3 to disk)

Use this to generate audio locally without Supabase upload.

From repo root:

- pnpm --filter @repo/tts-api tts:local -- --text "selamat pagi"

Optional flags:

- --voiceTier Standard|Wavenet (default: Standard)
- --languageCode id-ID (default: id-ID)
- --speakingRate 0.9 (default: 0.9)
- --outputDir local-audio (default: local-audio)
- --prefix debug
- --voiceName id-ID-Wavenet-A (overrides tier-derived voice)

Notes:

- Relative output directories are resolved from apps/tts-api.
- If you pass apps/tts-api/... it is normalized to avoid duplicate nesting.

Credentials for this script are read from env only:

- GOOGLE_SERVICE_ACCOUNT_JSON or GOOGLE_SERVICE_ACCOUNT_B64
- Also supports existing names: GOOGLE_SERVICE_ACCOUNT_KEY_JSON or GOOGLE_SERVICE_ACCOUNT_KEY_B64

## Voice Scanner Script (list/generate all voices)

List all voices for Indonesian:

- pnpm --filter @repo/tts-api tts:scan -- --languageCode id-ID

Generate one sample per available Indonesian voice:

- pnpm --filter @repo/tts-api tts:scan -- --languageCode id-ID --text "selamat pagi" --outputDir local-audio/voice-scan

Optional flags:

- --nameContains Wavenet (filter names)
- --limit 10 (test first N voices)
- --speakingRate 0.9
- --prefix compare
