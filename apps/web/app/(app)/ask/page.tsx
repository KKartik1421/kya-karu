import type { Metadata } from 'next';
import { SHERU } from '@kyakaru/core';

export const metadata: Metadata = { title: 'Ask Sheru' };

export default function AskPage() {
  return (
    <main className="stagger flex min-h-[70dvh] flex-col items-center justify-center text-center">
      <span style={{ '--i': 0 } as React.CSSProperties} className="text-7xl animate-bob">{SHERU.emoji}</span>
      <h1 style={{ '--i': 1 } as React.CSSProperties} className="mt-6 text-[44px] leading-[.9] font-black uppercase [font-stretch:125%]">
        Ask <span className="text-indigo">Sheru</span>
      </h1>
      <p style={{ '--i': 2 } as React.CSSProperties} className="mt-3 max-w-xs text-sm text-mute">
        The &ldquo;Kya Karu?&rdquo; chat is on its way. Sheru will answer from your real timetable and attendance, in Hinglish.
      </p>
    </main>
  );
}
