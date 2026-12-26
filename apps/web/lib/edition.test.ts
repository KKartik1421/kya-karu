import { describe, expect, it, vi } from 'vitest';
import { visibleFeatures } from '@kyakaru/core';
import { morningInApp, type FeedItem } from './browser-feed';
import { forEdition } from './edition';

describe('the download version (ADR 0064)', () => {
  /** The modules as a download is built, with or without the bot online. */
  const build = async (bot: string) => {
    vi.resetModules();
    vi.stubEnv('NEXT_PUBLIC_EDITION', 'download');
    vi.stubEnv('NEXT_PUBLIC_BOT', bot);
    const { forEdition } = await import('./edition');
    const { GUIDE_PROFILES } = await import('./guide-profiles');
    const { offlinePages } = await import('./offline-pages');
    vi.unstubAllEnvs();
    const features = visibleFeatures().map((f) => forEdition(f));
    for (const f of features) if (f.details) expect(f.details).toHaveLength(f.highlights.length);
    return { words: JSON.stringify([features, GUIDE_PROFILES]), pages: offlinePages() };
  };

  it('never promises Telegram, the extension or an email login', async () => {
    const { words, pages } = await build('');
    expect(words).not.toMatch(/telegram|extension|password|emailed/i);
    expect(pages).not.toContain('/attendance/telegram');
  });

  it('has Telegram once the bot is online, still no extension or email login (ADR 0065)', async () => {
    const { words, pages } = await build('1');
    expect(words).toMatch(/mark in 3 taps/);
    expect(words).toMatch(/graphs and Telegram/);
    expect(words).not.toMatch(/extension|password|emailed/i);
    expect(pages).toContain('/attendance/telegram');
  });

  it('leaves the normal app as it is', () => {
    for (const f of visibleFeatures()) expect(forEdition(f, false)).toBe(f);
  });

  it('shows the morning plan until noon and ticket reminders all day, once', () => {
    const item = (id: string, date = '2026-12-28', when = 'morning'): FeedItem => ({ id, date, when, title: '', body: '', path: '/' });
    const feed = [item('morning@2026-12-28'), item('trip@a'), item('mark@2026-12-28', '2026-12-28', '20:00'), item('morning@2026-12-29', '2026-12-29')];
    const ids = (time: string, shown: string[] = []) => morningInApp(feed, '2026-12-28', time, new Set(shown)).map((i) => i.id);
    expect(ids('04:30')).toEqual([]);
    expect(ids('08:00')).toEqual(['morning@2026-12-28', 'trip@a']);
    expect(ids('15:00')).toEqual(['trip@a']);
    expect(ids('08:00', ['morning@2026-12-28', 'trip@a'])).toEqual([]);
  });
});
