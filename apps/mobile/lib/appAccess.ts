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
        ? 'Your trial has ended. Contact your instructor if you want to continue.'
        : 'Your app access has ended. Contact your instructor to renew.';
    case 'revoked':
      return 'Your access to this app has been withdrawn. Contact your instructor if you think this is a mistake.';
    case 'not_started':
      return 'Your access is not active yet. Try again later or contact your instructor.';
    case 'not_whitelisted':
      return 'This account is not registered for app access. Contact your instructor if you think this is a mistake.';
    case 'no_profile':
      return 'We could not load your profile. Please sign in again or contact support.';
    default:
      return 'You cannot use the app right now. Contact your instructor.';
  }
}
