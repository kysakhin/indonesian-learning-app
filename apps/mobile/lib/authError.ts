import { AuthApiError } from '@supabase/supabase-js';

export function isAuthApiError(error: unknown): error is AuthApiError {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error instanceof AuthApiError || (error as { name?: string }).name === 'AuthApiError')
  );
}

export function isRefreshTokenError(error: unknown): boolean {
  if (!error) return false;
  const msg = typeof error === 'string' ? error : (error as { message?: string }).message || '';
  const code = (error as { code?: string }).code || '';

  const lowerMsg = msg.toLowerCase();
  const lowerCode = code.toLowerCase();

  return (
    lowerMsg.includes('invalid refresh token') ||
    lowerMsg.includes('refresh token not found') ||
    lowerMsg.includes('refresh_token_not_found') ||
    lowerCode === 'refresh_token_not_found' ||
    lowerCode === 'invalid_grant'
  );
}

export function getFriendlyAuthErrorMessage(error: unknown): string {
  if (!error) {
    return 'Er is een onbekende fout opgetreden. Probeer het opnieuw.';
  }

  const msg = typeof error === 'string' ? error : (error as { message?: string }).message || '';
  const code = (error as { code?: string }).code || '';
  const lowerMsg = msg.toLowerCase();
  const lowerCode = code.toLowerCase();

  // Invalid refresh token / session expired
  if (isRefreshTokenError(error)) {
    return 'Je sessie is verlopen. Log opnieuw in om door te gaan.';
  }

  // Not whitelisted / unauthorized email error (e.g. database trigger error during signup)
  if (
    lowerMsg.includes('not authorized to register') ||
    lowerMsg.includes('database error saving new user') ||
    lowerMsg.includes('failed to create database row') ||
    lowerMsg.includes('not_whitelisted') ||
    lowerMsg.includes('whitelisted_email') ||
    lowerMsg.includes('is not authorized')
  ) {
    return 'Dit e-mailadres is niet geregistreerd voor app-toegang. Neem contact op met je docent om toegang te krijgen.';
  }

  // Invalid login credentials
  if (
    lowerMsg.includes('invalid login credentials') ||
    lowerMsg.includes('invalid_credentials') ||
    lowerCode === 'invalid_credentials'
  ) {
    return 'Ongeldig e-mailadres of wachtwoord. Controleer je gegevens en probeer het opnieuw.';
  }

  // User already registered
  if (
    lowerMsg.includes('user already registered') ||
    lowerMsg.includes('user_already_exists') ||
    lowerCode === 'user_already_exists'
  ) {
    return 'Er bestaat al een account met dit e-mailadres. Probeer in te loggen.';
  }

  // Weak password
  if (
    lowerMsg.includes('password should be at least') ||
    lowerMsg.includes('weak_password') ||
    lowerCode === 'weak_password'
  ) {
    return 'Het wachtwoord moet minimaal 6 tekens lang zijn.';
  }

  // Email not confirmed
  if (
    lowerMsg.includes('email not confirmed') ||
    lowerCode === 'email_not_confirmed'
  ) {
    return 'Je e-mailadres is nog niet bevestigd. Controleer je inbox.';
  }

  // Rate limit / too many requests
  if (
    lowerMsg.includes('too many requests') ||
    lowerMsg.includes('rate limit') ||
    lowerCode === 'over_request_rate_limit' ||
    (error as { status?: number }).status === 429
  ) {
    return 'Te veel pogingen. Wacht even en probeer het later opnieuw.';
  }

  // Network / fetch errors
  if (
    lowerMsg.includes('network request failed') ||
    lowerMsg.includes('failed to fetch')
  ) {
    return 'Kan geen verbinding maken met de server. Controleer je internetverbinding.';
  }

  // Generic database jargon terms (prevent raw internal SQL/Postgres error messages)
  if (
    lowerMsg.includes('database error') ||
    lowerMsg.includes('postgres') ||
    lowerMsg.includes('database row') ||
    lowerMsg.includes('violates foreign key') ||
    lowerMsg.includes('duplicate key')
  ) {
    return 'Registratie mislukt. Controleer je gegevens of neem contact op met je docent.';
  }

  // Clean, plain-language fallback
  return 'Er is een fout opgetreden bij het inloggen of registreren. Probeer het opnieuw.';
}
