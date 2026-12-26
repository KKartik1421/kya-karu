'use client';

/** One line in the student's chosen language, for pages that render on the server. */
import type { ReactNode } from 'react';
import { buntyPrefs } from '@/lib/bunty';
import { useAppData } from '@/lib/store';

export function ByLang({ en, hinglish }: { en: ReactNode; hinglish: ReactNode }) {
  return buntyPrefs(useAppData()).lang === 'english' ? en : hinglish;
}
