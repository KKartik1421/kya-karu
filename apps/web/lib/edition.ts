/**
 * Which KYA KARU this is (ADR 0064). Normally the full app. `download` is the copy students run on
 * their own laptop from GitHub: no server behind it, so an app lock replaces email login, and every
 * reminder shows inside the app instead of the browser extension. Set by download.env.
 */
import type { Feature } from '@kyakaru/core';

export const DOWNLOAD = process.env.NEXT_PUBLIC_EDITION === 'download';
/** Downloads get Telegram once Bunty's bot is online for everyone (ADR 0065; `online` sets it). */
export const TELEGRAM = !DOWNLOAD || process.env.NEXT_PUBLIC_BOT === '1';

const NEEDS_SITE = TELEGRAM ? /extension|in your browser|on android/i : /telegram|extension|in your browser|on android/i;

/** Lines about things the download doesn't have are left out. */
export function forDownload(lines: readonly string[]): string[] {
  return lines.map((l) => l.replace(', Telegram and the extension', TELEGRAM ? ' and Telegram' : '')).filter((l) => !NEEDS_SITE.test(l));
}

/** A feature as this edition really has it. */
export function forEdition(f: Feature, download = DOWNLOAD): Feature {
  if (!download) return f;
  const keep = f.highlights.map((h) => !NEEDS_SITE.test(h));
  return {
    ...f,
    highlights: f.highlights.filter((_, i) => keep[i]),
    ...(f.details ? { details: f.details.filter((_, i) => keep[i]).map(forDownload) } : {}),
  };
}
