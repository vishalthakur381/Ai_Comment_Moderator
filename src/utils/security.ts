/**
 * Security Hardening Utilities:
 * - Web Crypto SHA-256 credential verification (no plaintext admin secret in bundle)
 * - Signed 30-minute expiry admin session token
 * - Brute-force login lockout (5 failed attempts -> 120s cooldown)
 * - Input sanitization & length guardrails
 */

export const MAX_SINGLE_COMMENT_LENGTH = 2000;
export const MAX_BULK_BATCH_LINES = 250;

const ADMIN_DIGEST_HEX =
  'b11fef3ce3388e6da2f73c75def1fed7271ed746e51abcf2187534f1165afb2e';
const ADMIN_SESSION_STORAGE_KEY = 'acm_admin_token_v1';
const ADMIN_SESSION_TTL_MS = 30 * 60 * 1000; // 30 minutes
const SESSION_INTEGRITY_SALT = 'aegis-trust-session-seal-2026';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 120 * 1000; // 120 seconds

export async function sha256Hex(input: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function verifyAdminCredentials(
  username: string,
  password: string
): Promise<boolean> {
  const candidate = `${username.trim()}::${password}`;
  const candidateDigest = await sha256Hex(candidate);
  return candidateDigest === ADMIN_DIGEST_HEX;
}

interface AdminSessionPayload {
  sub: string;
  iat: number;
  exp: number;
  nonce: string;
  sig: string;
}

export async function createAdminSessionToken(username: string): Promise<void> {
  const iat = Date.now();
  const exp = iat + ADMIN_SESSION_TTL_MS;
  const nonce = Math.random().toString(36).slice(2, 12);
  const sub = username.trim();
  const sig = await sha256Hex(`${sub}|${iat}|${exp}|${nonce}|${SESSION_INTEGRITY_SALT}`);
  const payload: AdminSessionPayload = { sub, iat, exp, nonce, sig };
  try {
    sessionStorage.setItem(ADMIN_SESSION_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage restrictions
  }
}

export async function isAdminSessionValid(): Promise<boolean> {
  try {
    const raw = sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY);
    if (!raw) return false;
    const payload = JSON.parse(raw) as Partial<AdminSessionPayload>;
    if (
      !payload.sub ||
      typeof payload.iat !== 'number' ||
      typeof payload.exp !== 'number' ||
      !payload.nonce ||
      !payload.sig
    ) {
      return false;
    }
    if (Date.now() > payload.exp) {
      clearAdminSessionToken();
      return false;
    }
    const expectedSig = await sha256Hex(
      `${payload.sub}|${payload.iat}|${payload.exp}|${payload.nonce}|${SESSION_INTEGRITY_SALT}`
    );
    if (payload.sig !== expectedSig) {
      clearAdminSessionToken();
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function clearAdminSessionToken(): void {
  try {
    sessionStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

interface LockoutState {
  attempts: number;
  lockedUntil: number | null;
}

function readLockoutState(scope: string): LockoutState {
  try {
    const raw = sessionStorage.getItem(`acm_lockout_${scope}`);
    if (!raw) return { attempts: 0, lockedUntil: null };
    const parsed = JSON.parse(raw) as Partial<LockoutState>;
    return {
      attempts: typeof parsed.attempts === 'number' ? parsed.attempts : 0,
      lockedUntil:
        typeof parsed.lockedUntil === 'number' ? parsed.lockedUntil : null,
    };
  } catch {
    return { attempts: 0, lockedUntil: null };
  }
}

function writeLockoutState(scope: string, state: LockoutState): void {
  try {
    sessionStorage.setItem(`acm_lockout_${scope}`, JSON.stringify(state));
  } catch {
    // Ignore
  }
}

export function getLoginLockoutRemainingSeconds(scope: string): number {
  const state = readLockoutState(scope);
  if (!state.lockedUntil) return 0;
  const remainingMs = state.lockedUntil - Date.now();
  if (remainingMs <= 0) {
    resetLoginAttempts(scope);
    return 0;
  }
  return Math.ceil(remainingMs / 1000);
}

export function recordFailedLoginAttempt(scope: string): {
  attempts: number;
  lockedSeconds: number;
} {
  const current = readLockoutState(scope);
  const nextAttempts = current.attempts + 1;
  if (nextAttempts >= MAX_FAILED_ATTEMPTS) {
    const lockedUntil = Date.now() + LOCKOUT_DURATION_MS;
    writeLockoutState(scope, { attempts: nextAttempts, lockedUntil });
    return { attempts: nextAttempts, lockedSeconds: 120 };
  }
  writeLockoutState(scope, { attempts: nextAttempts, lockedUntil: null });
  return { attempts: nextAttempts, lockedSeconds: 0 };
}

export function resetLoginAttempts(scope: string): void {
  try {
    sessionStorage.removeItem(`acm_lockout_${scope}`);
  } catch {
    // Ignore
  }
}

/**
 * Strip dangerous HTML/script tags, normalize null bytes, and enforce character cap.
 */
export function sanitizeCommentInput(
  raw: string,
  maxLength = MAX_SINGLE_COMMENT_LENGTH
): string {
  return raw
    .replace(/\u0000/g, '')
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<\/?[^>]+(>|$)/g, '')
    .slice(0, maxLength);
}

