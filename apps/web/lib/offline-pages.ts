/**
 * Every screen the service worker saves on the phone so the app opens with no internet
 * (ADR 0032). A test checks this list against the app's pages, so a new screen can't be
 * forgotten. Feature home routes come from the registry (ADR 0011).
 */
import { SHERU, isOpenable, visibleFeatures } from '@kyakaru/core';
import { TELEGRAM } from './edition';

const SHELL = ['/', '/home', '/ask', '/squad', '/me', '/offline', '/share', '/login', '/welcome'] as const;

/** Screens inside features, by feature route. */
const FEATURE_SCREENS: Readonly<Record<string, readonly string[]>> = {
  '/attendance': [
    '/attendance/calendar',
    '/attendance/telegram',
    '/attendance/chat',
    '/attendance/exams',
    '/attendance/graph',
    '/attendance/leave',
    '/attendance/semesters',
    '/attendance/setup',
    '/attendance/setup/calendar',
    '/attendance/setup/calendar/import',
    '/attendance/setup/photo',
    '/attendance/setup/semester',
    '/attendance/setup/subjects',
    '/attendance/setup/timetable',
  ],
};

export function offlinePages(): string[] {
  const features = visibleFeatures()
    .filter(isOpenable)
    .flatMap((f) => [f.route, ...(FEATURE_SCREENS[f.route] ?? [])]);
  // The website's guide pages (ADR 0039), one per guide in the squad.
  const guides = [SHERU, ...visibleFeatures().map((f) => f.guide)].map((g) => `/guides/${g.id}`);
  // Without a bot, the Telegram page leads elsewhere (next.config.ts), so there's nothing to save.
  return [...SHELL, ...features, ...guides].filter((p) => TELEGRAM || p !== '/attendance/telegram');
}

/** Files that aren't pages but the app needs offline. */
export const OFFLINE_FILES = [
  '/manifest.webmanifest',
  '/icon.svg',
  '/icons/icon-192.png',
  '/icons/apple-touch-icon.png',
  // Login without internet: the stage stills stand in for the clips (ADR 0053).
  '/login/stage-p.webp',
  '/login/stage-l.webp',
] as const;
