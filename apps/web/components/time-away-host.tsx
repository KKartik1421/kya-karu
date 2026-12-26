'use client';

/** Writes the marks due today for "attendance given" days and a planned start (ADR 0061): on open, on change, at midnight. */
import { useEffect } from 'react';
import { localToday } from '@/lib/model';
import { updateData, useAppData, useHydrated } from '@/lib/store';
import { settle } from '@/lib/time-away';

export function TimeAwayHost() {
  const data = useAppData();
  const hydrated = useHydrated();
  useEffect(() => {
    if (!hydrated || (!data.duties?.length && !data.chill?.until)) return;
    const run = () => {
      const next = settle(data, localToday());
      if (next !== data) updateData((d) => settle(d, localToday()));
    };
    run();
    const tick = window.setInterval(run, 60_000);
    const back = () => document.visibilityState === 'visible' && run();
    document.addEventListener('visibilitychange', back);
    return () => {
      window.clearInterval(tick);
      document.removeEventListener('visibilitychange', back);
    };
  }, [hydrated, data]);
  return null;
}
