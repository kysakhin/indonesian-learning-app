# TTS API Service

Node.js service for generating Indonesian pronunciation audio using Google Cloud TTS, uploading MP3 files to Supabase Storage, and returning public URLs.

## Endpoints

- GET /health
- POST /tts/generate

Request body:

{
  "text": "selamat pagi",
  "languageCode": "id-ID",
  "speakingRate": 0.9,
  "prefix": "typing-answer"
}

Response body:

{
  "audioUrl": "https://...",
  "path": "question-audio/typing-answer_selamat-pagi_...mp3"
}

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

- ENV=development -> Standard voice
- ENV=production -> WaveNet voice

Voice name is resolved as <languageCode>-<tier>-A, for example:

- id-ID-Standard-A in development
- id-ID-Wavenet-A in production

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
