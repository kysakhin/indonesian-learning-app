import { TextToSpeechClient } from '@google-cloud/text-to-speech';
import dotenv from 'dotenv';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

type VoiceTier = 'Standard' | 'Wavenet';

interface ServiceAccountJson {
  client_email: string;
  private_key: string;
  project_id?: string;
}

interface CliOptions {
  text: string;
  languageCode: string;
  speakingRate: number;
  voiceTier: VoiceTier;
  outputDir: string;
  prefix: string;
  voiceName?: string;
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
    .slice(0, 40);
}

function parseVoiceTier(raw: string | undefined): VoiceTier {
  if (!raw) return 'Standard';
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'standard') return 'Standard';
  if (normalized === 'wavenet' || normalized === 'wave-net') return 'Wavenet';
  throw new Error(`Invalid --voiceTier "${raw}". Use Standard or Wavenet.`);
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

  const text = args.get('text')?.trim() ?? '';
  if (!text) {
    throw new Error('Missing required --text. Example: --text "Selamat pagi"');
  }

  const languageCode = args.get('languageCode')?.trim() || 'id-ID';
  const speakingRateRaw = args.get('speakingRate')?.trim() || '0.9';
  const speakingRate = Number(speakingRateRaw);
  if (!Number.isFinite(speakingRate) || speakingRate <= 0) {
    throw new Error(`Invalid --speakingRate "${speakingRateRaw}". Use a positive number.`);
  }

  const voiceTier = parseVoiceTier(args.get('voiceTier'));
  const outputDir = args.get('outputDir')?.trim() || 'local-audio';
  const prefix = args.get('prefix')?.trim() || 'tts-debug';
  const voiceName = args.get('voiceName')?.trim();

  return {
    text,
    languageCode,
    speakingRate,
    voiceTier,
    outputDir,
    prefix,
    voiceName: voiceName || undefined,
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

function resolveVoiceName(languageCode: string, tier: VoiceTier): string {
  return `${languageCode}-${tier}-A`;
}

function resolveOutputDirectory(rawOutputDir: string): string {
  if (path.isAbsolute(rawOutputDir)) return rawOutputDir;

  // When running via `pnpm --filter`, cwd is often already apps/tts-api.
  // If caller passes apps/tts-api/<dir>, strip duplicated prefix to avoid nesting.
  const normalized = rawOutputDir.replace(/^\.\//, '').replace(/\\/g, '/');
  const withoutAppPrefix = normalized.startsWith('apps/tts-api/')
    ? normalized.slice('apps/tts-api/'.length)
    : normalized;

  return path.resolve(APP_DIR, withoutAppPrefix);
}

async function main() {
  loadEnvironmentFiles();
  const options = parseCliArgs(process.argv.slice(2));

  const ttsClient = createTtsClient();
  const voiceName = options.voiceName ?? resolveVoiceName(options.languageCode, options.voiceTier);

  const [ttsResponse] = await ttsClient.synthesizeSpeech({
    input: { text: options.text },
    voice: {
      languageCode: options.languageCode,
      name: voiceName,
      ssmlGender: 'FEMALE',
    },
    audioConfig: {
      audioEncoding: 'MP3',
      speakingRate: options.speakingRate,
    },
  });

  if (!ttsResponse.audioContent) {
    throw new Error('Google TTS returned empty audio content.');
  }

  const outDirAbsolute = resolveOutputDirectory(options.outputDir);

  await fs.mkdir(outDirAbsolute, { recursive: true });

  const filename = `${sanitizeFilePart(options.prefix)}_${sanitizeFilePart(options.text)}_${Date.now()}.mp3`;
  const outPath = path.join(outDirAbsolute, filename);

  const audioBuffer = Buffer.isBuffer(ttsResponse.audioContent)
    ? ttsResponse.audioContent
    : Buffer.from(ttsResponse.audioContent as Uint8Array);

  await fs.writeFile(outPath, audioBuffer);

  console.log('Saved MP3:', outPath);
  console.log('Voice:', voiceName);
  console.log('Language:', options.languageCode);
  console.log('Speaking rate:', options.speakingRate);
  console.log('Tier:', options.voiceTier);
}

main().catch((err) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error('TTS debug script failed:', message);
  process.exit(1);
});
