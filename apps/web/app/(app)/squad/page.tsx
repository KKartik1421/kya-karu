import type { Metadata } from 'next';
import Link from 'next/link';
import { SHERU, isOpenable, visibleFeatures, type Feature } from '@kyakaru/core';

export const metadata: Metadata = { title: 'Squad' };

/** The Squad hub: built entirely from the feature registry, so new features appear here automatically. */
export default function SquadPage() {
  const features = visibleFeatures();

  return (
    <main className="stagger space-y-6">
      <header style={{ '--i': 0 } as React.CSSProperties}>
        <p className="text-[10px] font-bold tracking-[.3em] text-mute uppercase">The squad</p>
        <h1 className="mt-2 text-[44px] leading-[.9] font-black uppercase [font-stretch:125%]">
          One app.
          <br />
          <span className="text-indigo">A whole squad.</span>
        </h1>
        <p className="mt-3 text-sm text-mute">
          {SHERU.emoji} <strong className="text-ink">Sheru leads the gang.</strong> Each guide handles one part of hostel life.
        </p>
      </header>

      <ul className="grid grid-cols-2 gap-3">
        {features.map((f, i) => (
          <li key={f.id} style={{ '--i': i + 1 } as React.CSSProperties}>
            <FeatureCard feature={f} />
          </li>
        ))}
      </ul>
    </main>
  );
}

function FeatureCard({ feature: f }: { feature: Feature }) {
  const open = isOpenable(f);
  const body = (
    <>
      <span className="flex items-start justify-between">
        <span className={`text-4xl ${open ? 'animate-bob' : 'grayscale-[.4]'}`}>{f.guide.emoji}</span>
        <span
          className={`rounded-full px-2 py-1 text-[9px] font-bold tracking-[.2em] uppercase ${
            open ? 'bg-indigo text-white' : 'bg-ink/5 text-mute'
          }`}
        >
          {open ? (f.status === 'beta' ? 'Beta' : 'Open') : `Phase ${f.phase}`}
        </span>
      </span>
      <span className="mt-4 block text-xl font-black uppercase [font-stretch:125%]">{f.guide.name}</span>
      <span className="block text-[10px] font-bold tracking-[.2em] text-indigo uppercase">{f.name}</span>
      <span className="mt-2 block text-xs leading-snug text-mute">{f.tagline}</span>
    </>
  );

  const base = 'block h-full rounded-[24px] p-4 transition-all duration-500';
  return open ? (
    <Link
      href={f.route}
      className={`${base} bg-bone-2 shadow-[0_1px_0_var(--color-line)] hover:-translate-y-1 hover:shadow-[0_18px_40px_rgb(11_11_11/0.08)] active:scale-[.98]`}
    >
      {body}
    </Link>
  ) : (
    <div aria-disabled className={`${base} bg-white/35`}>
      {body}
    </div>
  );
}
