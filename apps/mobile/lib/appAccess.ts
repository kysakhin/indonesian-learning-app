import type { AppAccessReason, AppAccessResult } from '@repo/shared';

const KNOWN: AppAccessReason[] = [
  'ok',
  'not_authenticated',
  'no_profile',
  'not_whitelisted',
  'revoked',
  'not_started',
  'expired',
  'unknown',
];

export function parseAppAccessRpcPayload(data: unknown): AppAccessResult {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { allowed: false, reason: 'unknown', is_trial: false, access_ends_at: null };
  }
  const o = data as Record<string, unknown>;
  const raw = typeof o.reason === 'string' ? o.reason : 'unknown';
  const reason = (KNOWN.includes(raw as AppAccessReason) ? raw : 'unknown') as AppAccessReason;
  let access_ends_at: string | null = null;
  if (typeof o.access_ends_at === 'string') access_ends_at = o.access_ends_at;
  else if (o.access_ends_at === null || o.access_ends_at === undefined) access_ends_at = null;

  let access_starts_at: string | null | undefined;
  if (typeof o.access_starts_at === 'string') access_starts_at = o.access_starts_at;

  return {
    allowed: Boolean(o.allowed),
    reason,
    is_trial: Boolean(o.is_trial),
    access_ends_at,
    access_starts_at,
  };
}

export function accessDeniedMessage(result: AppAccessResult): string {
  switch (result.reason) {
    case 'expired':
      return result.is_trial
        // 'Your trial has ended. Contact your instructor if you want to continue.'
        ? 'Je proefperiode is afgelopen. Neem contact op met je docent als je door wilt gaan.'
        // 'Your app access has ended. Contact your instructor to renew.'
        : 'Je toegang tot de app is beëindigd. Neem contact op met je docent om te verlengen.';
    case 'revoked':
      // 'Your access to this app has been withdrawn. Contact your instructor if you think this is a mistake.'
      return 'Je toegang tot deze app is ingetrokken. Neem contact op met je docent als je denkt dat dit een fout is.';
    case 'not_started':
      // 'Your access is not active yet. Try again later or contact your instructor.'
      return 'Je toegang is nog niet actief. Probeer het later opnieuw of neem contact op met je docent.';
    case 'not_whitelisted':
      // 'This account is not registered for app access. Contact your instructor if you think this is a mistake.'
      return 'Dit account is niet geregistreerd voor app-toegang. Neem contact op met je docent als je denkt dat dit een fout is.';
    case 'no_profile':
      // 'We could not load your profile. Please sign in again or contact support.'
      return 'We konden je profiel niet laden. Log opnieuw in of neem contact op met de ondersteuning.';
    default:
      // 'You cannot use the app right now. Contact your instructor.'
      return 'Je kunt de app nu niet gebruiken. Neem contact op met je docent.';
  }
}
