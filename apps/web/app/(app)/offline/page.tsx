import type { Metadata } from 'next';
import Link from 'next/link';
import { isOpenable, visibleFeatures } from '@kyakaru/core';

export const metadata: Metadata = { title: 'Offline' };

/** Shown by the service worker for a screen that isn't saved yet and there's no internet (ADR 0032). */
export default function OfflinePage() {
  const features = visibleFeatures().filter(isOpenable);
  return (
    <main className="stagger space-y-6 pt-6">
      <span style={{ '--i': 0 } as React.CSSProperties} className="block text-7xl animate-bob">
        📴
      </span>
      <h1 style={{ '--i': 1 } as React.CSSProperties} className="text-[44px] leading-[.9] font-black uppercase [font-stretch:125%]">
        No internet,
        <br />
        <span className="text-indigo">no tension.</span>
      </h1>
      <p style={{ '--i': 2 } as React.CSSProperties} className="max-w-sm text-sm text-mute">
        This screen isn&apos;t saved on your phone yet. Your attendance, marking, bunks, graphs and Bunty&apos;s phrases all work offline. The rest comes back with the net.
      </p>
      <div style={{ '--i': 3 } as React.CSSProperties} className="grid gap-2">
        {features.map((f) => (
          <Link key={f.id} href={f.route} className="flex items-center gap-3 rounded-[22px] bg-indigo p-4 font-black text-white transition-transform active:scale-[.98]">
            <span className="text-3xl">{f.guide.emoji}</span>
            <span>{f.name}</span>
            <span className="ml-auto">↗</span>
          </Link>
        ))}
        <Link href="/home" className="rounded-[22px] bg-bone-2 p-4 text-center font-bold shadow-[0_1px_0_var(--color-line)]">
          Home
        </Link>
      </div>
    </main>
  );
}
