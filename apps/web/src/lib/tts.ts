import type { GenerateTtsRequest } from '@repo/shared';
import { generateTtsAudio } from './api';

export function formatTtsError(err: unknown): string {
  if (err instanceof TypeError) {
    const msg = err.message.toLowerCase();
    if (msg.includes('fetch') || msg.includes('network')) {
      return 'Could not reach the speech server. Check that it is running and that the web app is configured with the correct speech server address.';
    }
  }
  if (err instanceof Error) {
    if (err.message.includes('VITE_TTS_API_URL')) {
      return 'The speech server address is not configured for this site.';
    }
    return err.message;
  }
  return 'Something went wrong while creating computer speech.';
}

export async function tryGenerateTts(
  payload: GenerateTtsRequest
): Promise<{ audioUrl: string | null; errorMessage: string | null }> {
  try {
    const r = await generateTtsAudio(payload);
    return { audioUrl: r.audioUrl, errorMessage: null };
  } catch (e) {
    console.error('TTS request failed:', e);
    return { audioUrl: null, errorMessage: formatTtsError(e) };
  }
}
