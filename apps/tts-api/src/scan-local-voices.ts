import { TextToSpeechClient } from '@google-cloud/text-to-speech';
import dotenv from 'dotenv';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

interface ServiceAccountJson {
  client_email: string;
  private_key: string;
  project_id?: string;
}

interface CliOptions {
  languageCode: string;
  outputDir: string;
  speakingRate: number;
  prefix: string;
  text?: string;
  nameContains?: string;
  limit?: number;
}

const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function loadEnvironmentFiles(): void {
  const filenames = ['.env.development', '.env.dev', '.env'];
  const roots = [APP_DIR, process.cwd()];
  for (const root of roots) {
    for (const filename of filenames) {
      dotenv.config({ path: path.join(root, filename), override: false });
    }
  }
}

function sanitizeFilePart(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 60);
}

function parseCliArgs(argv: string[]): CliOptions {
  const args = new Map<string, string>();

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;

    const [rawKey, inlineValue] = token.split('=', 2);
    const key = rawKey.replace(/^--/, '');
    const next = argv[i + 1];
    const value = inlineValue ?? (next && !next.startsWith('--') ? next : 'true');

    args.set(key, value);

    if (inlineValue === undefined && next && !next.startsWith('--')) {
      i += 1;
    }
  }

  const languageCode = args.get('languageCode')?.trim() || 'id-ID';
  const outputDir = args.get('outputDir')?.trim() || 'local-audio/voice-scan';
  const speakingRateRaw = args.get('speakingRate')?.trim() || '0.9';
  const speakingRate = Number(speakingRateRaw);
  if (!Number.isFinite(speakingRate) || speakingRate <= 0) {
    throw new Error(`Invalid --speakingRate "${speakingRateRaw}". Use a positive number.`);
  }

  const text = args.get('text')?.trim() || undefined;
  const nameContains = args.get('nameContains')?.trim() || undefined;

  const limitRaw = args.get('limit')?.trim();
  const limit = limitRaw ? Number(limitRaw) : undefined;
  if (limitRaw && (!Number.isFinite(limit) || (limit as number) <= 0)) {
    throw new Error(`Invalid --limit "${limitRaw}". Use a positive integer.`);
  }

  const prefix = args.get('prefix')?.trim() || 'voice-scan';

  return {
    languageCode,
    outputDir,
    speakingRate,
    prefix,
    text,
    nameContains,
    limit,
  };
}

function readServiceAccountFromEnv(): ServiceAccountJson {
  const rawJson = process.env.GOOGLE_SERVICE_ACCOUNT_JSON
    ?? process.env.GOOGLE_SERVICE_ACCOUNT_KEY_JSON;
  const base64 = process.env.GOOGLE_SERVICE_ACCOUNT_B64
    ?? process.env.GOOGLE_SERVICE_ACCOUNT_KEY_B64;

  if (!rawJson && !base64) {
    throw new Error(
      'Missing Google credentials env. Set GOOGLE_SERVICE_ACCOUNT_JSON or GOOGLE_SERVICE_ACCOUNT_B64 (KEY_JSON/KEY_B64 also supported).'
    );
  }

  const json = rawJson ?? Buffer.from(base64 as string, 'base64').toString('utf8');
  const parsed = JSON.parse(json) as ServiceAccountJson;

  if (!parsed.client_email || !parsed.private_key) {
    throw new Error('Service account JSON must contain client_email and private_key.');
  }

  return parsed;
}

function createTtsClient(): TextToSpeechClient {
  const credentials = readServiceAccountFromEnv();
  return new TextToSpeechClient({
    credentials: {
      client_email: credentials.client_email,
      private_key: credentials.private_key,
    },
    projectId: credentials.project_id,
  });
}

function resolveOutputDirectory(rawOutputDir: string): string {
  if (path.isAbsolute(rawOutputDir)) return rawOutputDir;

  const normalized = rawOutputDir.replace(/^\.\//, '').replace(/\\/g, '/');
  const withoutAppPrefix = normalized.startsWith('apps/tts-api/')
    ? normalized.slice('apps/tts-api/'.length)
    : normalized;

  return path.resolve(APP_DIR, withoutAppPrefix);
}

function genderLabel(value: string | number | null | undefined): string {
  if (value === 'MALE' || value === 'FEMALE' || value === 'NEUTRAL' || value === 'SSML_VOICE_GENDER_UNSPECIFIED') {
    return value;
  }
  if (value === 1) return 'MALE';
  if (value === 2) return 'FEMALE';
  if (value === 3) return 'NEUTRAL';
  return 'SSML_VOICE_GENDER_UNSPECIFIED';
}

async function main() {
  loadEnvironmentFiles();
  const options = parseCliArgs(process.argv.slice(2));

  const ttsClient = createTtsClient();

  const [voicesResponse] = await ttsClient.listVoices({ languageCode: options.languageCode });
  const allVoices = voicesResponse.voices ?? [];

  let voices = allVoices
    .filter((v) => v.name && (v.languageCodes ?? []).some((lc) => lc === options.languageCode))
    .sort((a, b) => (a.name ?? '').localeCompare(b.name ?? ''));

  if (options.nameContains) {
    const needle = options.nameContains.toLowerCase();
    voices = voices.filter((v) => (v.name ?? '').toLowerCase().includes(needle));
  }

  if (options.limit) {
    voices = voices.slice(0, options.limit);
  }

  if (voices.length === 0) {
    console.log(`No voices found for ${options.languageCode}.`);
    return;
  }

  console.log(`Found ${voices.length} voice(s) for ${options.languageCode}:`);
  for (const voice of voices) {
    console.log(
      `- ${voice.name} | gender=${genderLabel(voice.ssmlGender)} | sampleRate=${voice.naturalSampleRateHertz ?? 'n/a'}`
    );
  }

  if (!options.text) {
    console.log('No --text provided; listed voices only.');
    return;
  }

  const outDirAbsolute = resolveOutputDirectory(options.outputDir);
  await fs.mkdir(outDirAbsolute, { recursive: true });

  console.log(`Generating samples for text: "${options.text}"`);
  console.log(`Output dir: ${outDirAbsolute}`);

  for (const voice of voices) {
    if (!voice.name) continue;

    const [ttsResponse] = await ttsClient.synthesizeSpeech({
      input: { text: options.text },
      voice: {
        languageCode: options.languageCode,
        name: voice.name,
        ssmlGender: voice.ssmlGender,
      },
      audioConfig: {
        audioEncoding: 'MP3',
        speakingRate: options.speakingRate,
      },
    });

    if (!ttsResponse.audioContent) {
      console.warn(`Skipping ${voice.name}: empty audio content.`);
      continue;
    }

    const filename = `${sanitizeFilePart(options.prefix)}_${sanitizeFilePart(voice.name)}_${Date.now()}.mp3`;
    const outPath = path.join(outDirAbsolute, filename);

    const audioBuffer = Buffer.isBuffer(ttsResponse.audioContent)
      ? ttsResponse.audioContent
      : Buffer.from(ttsResponse.audioContent as Uint8Array);

    await fs.writeFile(outPath, audioBuffer);
    console.log(`Saved: ${outPath}`);
  }
}

main().catch((err) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error('Voice scan script failed:', message);
  process.exit(1);
});
