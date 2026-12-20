'use client';

/** Home greets the student by the name they gave Sheru (ADR 0054). Nothing for a guest. */
import { useAppData, useHydrated } from '@/lib/store';

export function HelloName() {
  const hydrated = useHydrated();
  const name = useAppData().profile?.name;
  if (!hydrated || !name) return null;
  return (
    <p className="mb-2 text-sm font-bold text-mute" style={{ animation: 'rise .7s var(--ease-out-expo) both' }}>
      Hi <span className="text-ink">{name}</span> <span className="inline-block origin-[70%_70%] animate-[wiggle_1.2s_ease-in-out_2]">👋</span>
    </p>
  );
}
