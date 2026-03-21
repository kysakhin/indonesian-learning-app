import { createAudioPlayer, setAudioModeAsync } from "expo-audio";
import type { AudioPlayer } from "expo-audio";

// Keep a small in-memory cache of players so repeated taps feel instant.
// In practice, each lesson question only exposes a handful of audio URLs.
const MAX_CACHED_PLAYERS = 12;

let audioConfigured = false;
let currentPlayer: AudioPlayer | null = null;
let playRequestId = 0;

const playerCache = new Map<
  string,
  {
    player: AudioPlayer;
    lastUsedAt: number;
  }
>();

async function ensureAudioConfigured() {
  if (audioConfigured) return;

  // Basic audio UX for learning apps:
  // - allow playback in silent mode
  // - don't try to keep background audio (we only play short clips)
  await setAudioModeAsync({
    playsInSilentMode: true,
    shouldPlayInBackground: false,
    interruptionMode: "mixWithOthers",
  });

  audioConfigured = true;
}

function getOrCreatePlayer(url: string) {
  const cached = playerCache.get(url);
  if (cached) {
    cached.lastUsedAt = Date.now();
    return cached.player;
  }

  // Creating the player eagerly primes the native side for instant playback.
  const player = createAudioPlayer(url);
  playerCache.set(url, { player, lastUsedAt: Date.now() });
  evictIfNeeded();
  return player;
}

function evictIfNeeded() {
  if (playerCache.size <= MAX_CACHED_PLAYERS) return;

  // Evict least recently used player.
  let lruKey: string | null = null;
  let lruAt = Number.POSITIVE_INFINITY;

  for (const [key, value] of playerCache.entries()) {
    if (value.lastUsedAt < lruAt) {
      lruAt = value.lastUsedAt;
      lruKey = key;
    }
  }

  if (!lruKey) return;

  const evicted = playerCache.get(lruKey);
  if (evicted) {
    // `remove()` frees native resources from memory.
    evicted.player.remove();
  }
  playerCache.delete(lruKey);
}

/**
 * Eagerly create players for the given URLs so the first user tap is instant.
 * Call this when a question mounts with all its audio URLs.
 */
export async function preloadAudioUrls(urls: (string | null | undefined)[]) {
  await ensureAudioConfigured();
  const unique = Array.from(new Set(urls.filter((u): u is string => Boolean(u))));
  if (unique.length === 0) return;

  // Prime the cache by creating players. The native side starts buffering
  // the audio source as soon as the player is created.
  for (const url of unique) {
    getOrCreatePlayer(url);
  }
}

// Kept as a tiny wrapper so screens can eagerly configure audio mode on mount.
export async function configureAudioUrls() {
  await ensureAudioConfigured();
}

/**
 * Play audio from the given URL. If the same URL is tapped again, it replays
 * from the beginning. Any previously playing audio is stopped first.
 */
export async function playAudioUrl(url: string | null | undefined) {
  if (!url) return;
  const requestId = ++playRequestId;

  await ensureAudioConfigured();
  const player = getOrCreatePlayer(url);

  // A newer tap came in while this one was awaiting setup.
  if (requestId !== playRequestId) return;

  // Stop any other player that was active.
  if (currentPlayer && currentPlayer !== player) {
    try { currentPlayer.pause(); } catch { /* ignore */ }
  }
  currentPlayer = player;

  // Force-reset the source so playback always starts from the beginning.
  // Using replace() is more reliable than seekTo(0) after a clip finishes,
  // because expo-audio can leave the player in an idle state after completion.
  try {
    player.replace(url);
  } catch {
    // If replace fails, still attempt play on the existing state.
  }

  try {
    player.play();
  } catch {
    // Best-effort playback.
  }
}

/**
 * Clean up all cached players and stop any active playback.
 * Call this when leaving a lesson screen.
 */
export async function cleanupAudioCache() {
  // Invalidate any in-flight play requests so stale awaits don't resume playback.
  playRequestId++;

  if (currentPlayer) {
    try {
      currentPlayer.pause();
    } catch {
      // Ignore pause errors during teardown.
    }
  }

  for (const { player } of playerCache.values()) {
    try {
      player.remove();
    } catch {
      // Ignore remove errors during teardown.
    }
  }

  playerCache.clear();
  currentPlayer = null;
}
