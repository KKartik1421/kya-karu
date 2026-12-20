/**
 * The account password (ADR 0055), hashed on the device with PBKDF2-SHA256 (Web Crypto). The
 * password itself is never stored or sent anywhere. At launch the cloud account takes this over.
 */
export interface PasswordHash {
  readonly alg: 'pbkdf2-sha256';
  readonly iter: number;
  readonly salt: string;
  readonly hash: string;
}

const ITER = 210_000;
const b64 = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function derive(password: string, salt: Uint8Array, iter: number): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: iter }, key, 256);
  return b64(bits);
}

export async function hashPassword(password: string): Promise<PasswordHash> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { alg: 'pbkdf2-sha256', iter: ITER, salt: b64(salt), hash: await derive(password, salt, ITER) };
}

export async function checkPassword(password: string, stored: PasswordHash): Promise<boolean> {
  const got = await derive(password, unb64(stored.salt), stored.iter);
  if (got.length !== stored.hash.length) return false;
  let diff = 0;
  for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ stored.hash.charCodeAt(i);
  return diff === 0;
}

export const MIN_PASSWORD = 8;

/** 0 = too short, 1 weak, 2 okay, 3 strong. */
export function passwordStrength(p: string): 0 | 1 | 2 | 3 {
  if (p.length < MIN_PASSWORD) return 0;
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(p)).length;
  if (p.length >= 12 && kinds >= 3) return 3;
  return kinds >= 2 || p.length >= 12 ? 2 : 1;
}
