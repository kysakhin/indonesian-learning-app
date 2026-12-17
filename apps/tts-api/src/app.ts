import express, { type Request, type Response } from 'express';
import cors from 'cors';
import { TextToSpeechClient } from '@google-cloud/text-to-speech';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function resolveRuntimeEnv(): 'development' | 'production' {
  const raw = (process.env.ENV ?? process.env.NODE_ENV ?? 'development').toLowerCase();
  return raw === 'production' || raw === 'prod' ? 'production' : 'development';
}

function loadEnvironmentFiles(env: 'development' | 'production'): void {
  const filenames = env === 'production'
    ? ['.env.production', '.env.prod', '.env']
    : ['.env.development', '.env.dev', '.env'];

  const roots = [APP_DIR, process.cwd()];
  for (const root of roots) {
    for (const filename of filenames) {
      dotenv.config({ path: path.join(root, filename), override: true });
    }
  }
}

const RUNTIME_ENV = resolveRuntimeEnv();
loadEnvironmentFiles(RUNTIME_ENV);
process.env.ENV = RUNTIME_ENV;

const DEFAULT_LANGUAGE_CODE = 'id-ID';
const DEFAULT_SPEAKING_RATE = 0.8;
const AUDIO_BUCKET = process.env.SUPABASE_AUDIO_BUCKET ?? 'question-audio';
const ENV = process.env.ENV === 'production' ? 'production' : 'development';
/** Chirp 3 HD voice name suffix (e.g. Aoede). Full name is `${languageCode}-Chirp3-HD-${suffix}`. */
const CHIRP3_HD_VOICE_SUFFIX = (process.env.GOOGLE_TTS_CHIRP3_VOICE_SUFFIX ?? 'Aoede').trim() || 'Aoede';

const MAX_TEXT_LENGTH = 300;
const MAX_REQUESTS_PER_MINUTE = 20;
const MAX_REQUESTS_PER_DAY = 300;

export { ENV, DEFAULT_LANGUAGE_CODE, DEFAULT_SPEAKING_RATE };

interface GenerateTtsBody {
  text?: string;
  languageCode?: string;
  speakingRate?: number;
}

interface ServiceAccountJson {
  client_email: string;
  private_key: string;
  project_id?: string;
}

function resolveVoiceName(languageCode: string): string {
  const override = process.env.GOOGLE_TTS_VOICE_NAME?.trim();
  if (override) return override;
  return `${languageCode}-Chirp3-HD-${CHIRP3_HD_VOICE_SUFFIX}`;
}

function readServiceAccountFromEnv(): ServiceAccountJson | undefined {
  const rawJson = process.env.GOOGLE_SERVICE_ACCOUNT_KEY_JSON;
  const base64 = process.env.GOOGLE_SERVICE_ACCOUNT_KEY_B64;

  if (!rawJson && !base64) {
    console.warn('No Google service account credentials found in environment variables');
    return undefined;
  }

  const json = rawJson ?? Buffer.from(base64 as string, 'base64').toString('utf8');
  const parsed = JSON.parse(json) as ServiceAccountJson;

  if (!parsed.client_email || !parsed.private_key) {
    throw new Error('Google service account env is missing client_email or private_key');
  }

  return parsed;
}

function createTtsClient(): TextToSpeechClient {
  const credentials = readServiceAccountFromEnv();
  if (!credentials) {
    return new TextToSpeechClient();
  }

  return new TextToSpeechClient({
    credentials: {
      client_email: credentials.client_email,
      private_key: credentials.private_key,
    },
    projectId: credentials.project_id,
  });
}

function createSupabaseClients() {
  const supabaseUrl = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    throw new Error('SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY are required');
  }

  return {
    authClient: createClient(supabaseUrl, anonKey),
    adminClient: createClient(supabaseUrl, serviceRoleKey),
  };
}

async function assertAdminFromBearerToken(req: Request<any, any, any, any>): Promise<string> {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    throw Object.assign(new Error('Missing bearer token'), { statusCode: 401 });
  }

  const token = authHeader.slice('Bearer '.length);
  const { authClient, adminClient } = createSupabaseClients();

  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !authData.user) {
    throw Object.assign(new Error('Invalid session token'), { statusCode: 401 });
  }

  const { data: userRow, error: userError } = await adminClient
    .from('users')
    .select('is_admin')
    .eq('id', authData.user.id)
    .single();

  if (userError || !userRow?.is_admin) {
    throw Object.assign(new Error('Admin access required'), { statusCode: 403 });
  }

  return authData.user.id;
}

/** Counts this user's TTS calls in the last minute and day (stored in tts_requests, since Vercel has no shared memory). */
async function assertWithinRateLimit(adminClient: ReturnType<typeof createSupabaseClients>['adminClient'], userId: string): Promise<void> {
  const countSince = async (ms: number) => {
    const { count, error } = await adminClient
      .from('tts_requests')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .gte('created_at', new Date(Date.now() - ms).toISOString());
    if (error) throw new Error(`Failed to check rate limit: ${error.message}`);
    return count ?? 0;
  };

  if ((await countSince(60_000)) >= MAX_REQUESTS_PER_MINUTE) {
    throw Object.assign(new Error('Too many audio requests. Please wait a minute and try again.'), { statusCode: 429 });
  }
  if ((await countSince(86_400_000)) >= MAX_REQUESTS_PER_DAY) {
    throw Object.assign(new Error('Daily audio limit reached. Please try again tomorrow.'), { statusCode: 429 });
  }

  const { error } = await adminClient.from('tts_requests').insert({ user_id: userId });
  if (error) throw new Error(`Failed to log request: ${error.message}`);
}

const app = express();

app.use(express.json({ limit: '1mb' }));
app.use(
  cors({
    origin: (origin, callback) => {
      const allowed = (process.env.CORS_ORIGINS ?? '').split(',').map((x) => x.trim()).filter(Boolean);
      if (allowed.length === 0 || !origin || allowed.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error('CORS blocked for this origin'));
    },
  })
);

app.get('/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

app.post('/tts/generate', async (req: Request<unknown, unknown, GenerateTtsBody>, res: Response) => {
  try {
    const userId = await assertAdminFromBearerToken(req);

    const text = req.body.text?.trim();
    if (!text) {
      res.status(400).json({ error: 'text is required' });
      return;
    }
    if (text.length > MAX_TEXT_LENGTH) {
      res.status(400).json({ error: `Text is too long. Please keep it under ${MAX_TEXT_LENGTH} characters.` });
      return;
    }

    const languageCode = req.body.languageCode ?? DEFAULT_LANGUAGE_CODE;
    const speakingRate = req.body.speakingRate ?? DEFAULT_SPEAKING_RATE;
    const voiceName = resolveVoiceName(languageCode);

    // Same text + voice + speed always gets the same file name, so existing audio is reused.
    const hash = createHash('sha256')
      .update(JSON.stringify([text, languageCode, voiceName, speakingRate]))
      .digest('hex');
    const filename = `tts-${hash}.mp3`;
    const storagePath = `${AUDIO_BUCKET}/${filename}`;

    const { adminClient } = createSupabaseClients();
    const audioUrl = adminClient.storage.from(AUDIO_BUCKET).getPublicUrl(filename).data.publicUrl;

    const { data: existing } = await adminClient.storage.from(AUDIO_BUCKET).list('', { search: filename, limit: 1 });
    if (existing?.some((file) => file.name === filename)) {
      res.json({ audioUrl, path: storagePath });
      return;
    }

    await assertWithinRateLimit(adminClient, userId);

    const ttsClient = createTtsClient();
    const [ttsResponse] = await ttsClient.synthesizeSpeech({
      input: { text },
      voice: {
        languageCode,
        name: voiceName,
      },
      audioConfig: {
        audioEncoding: 'MP3',
        speakingRate,
      },
    });

    if (!ttsResponse.audioContent) {
      res.status(502).json({ error: 'Google TTS returned empty audio content' });
      return;
    }

    const audioBuffer = Buffer.isBuffer(ttsResponse.audioContent)
      ? ttsResponse.audioContent
      : Buffer.from(ttsResponse.audioContent as Uint8Array);

    const { error: uploadError } = await adminClient.storage
      .from(AUDIO_BUCKET)
      .upload(filename, audioBuffer, {
        contentType: 'audio/mpeg',
        upsert: true,
      });

    if (uploadError) {
      res.status(500).json({ error: `Failed to upload audio: ${uploadError.message}` });
      return;
    }

    res.json({ audioUrl, path: storagePath });
  } catch (error) {
    const statusCode = typeof error === 'object' && error && 'statusCode' in error
      ? Number((error as { statusCode: number }).statusCode)
      : 500;
    const message = error instanceof Error ? error.message : 'Unexpected error';
    res.status(statusCode).json({ error: message });
  }
});

export default app;
