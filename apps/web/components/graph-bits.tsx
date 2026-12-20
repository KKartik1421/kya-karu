/** Small pieces shared by the semester graph and My semesters (ADR 0049). */
import type { IdealSetting } from '@/lib/store';

export const IDEALS: { value: IdealSetting; label: string; hint: string }[] = [
  { value: 'min', label: 'Minimum', hint: 'Just clear the minimum. Max bunks, zero buffer.' },
  { value: 'min+5', label: 'Safe', hint: '5% above the minimum: room for a fever week.' },
  { value: 85, label: '85%', hint: 'Comfortable. Teachers notice you.' },
  { value: 90, label: '90%', hint: 'Topper zone.' },
  { value: 100, label: 'Every class', hint: 'Not a single bunk.' },
  { value: 70, label: '70%', hint: 'Below most colleges’ 75%. Bunty plans to it but keeps warning you.' },
];

export function idealFor(setting: IdealSetting, minimum: number): number {
  if (setting === 'min') return minimum;
  if (setting === 'min+5') return Math.min(100, minimum + 5);
  return Math.max(1, Math.min(100, Math.round(setting)));
}
export function idealName(setting: IdealSetting): string {
  return setting === 'min' ? 'Minimum' : setting === 'min+5' ? 'Safe' : setting === 100 ? 'Every class' : 'Target';
}
export const floorPct = (v: number | null) => (v === null ? '—' : `${Math.floor(v)}%`);

export function Bunty({ i, text }: { i: number; text: string }) {
  return (
    <div style={{ '--i': i } as React.CSSProperties} className="flex items-start gap-2.5">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-xl shadow-[0_6px_18px_rgb(0_0_0/0.06)] animate-bob">🐓</span>
      <p key={text} className="animate-pop rounded-[18px] rounded-tl-md bg-white/80 px-3.5 py-2.5 text-sm leading-snug shadow-[0_1px_0_var(--color-line)]">
        {text}
      </p>
    </div>
  );
}

export function Stat({ label, value, sub, warn, accent }: { label: string; value: string; sub: string; warn?: boolean; accent?: boolean }) {
  return (
    <div className={`min-w-0 rounded-[22px] p-4 ${accent ? 'bg-ink text-white' : 'bg-bone-2 shadow-[0_1px_0_var(--color-line)]'}`}>
      <p className={`text-[10px] font-bold tracking-[.2em] uppercase ${accent ? 'text-white/60' : 'text-mute'}`}>{label}</p>
      <p key={value} className={`mt-1 ${value.length > 6 ? 'text-xl' : 'text-[30px]'} leading-none font-black tabular-nums animate-pop ${warn ? 'text-must' : accent ? 'text-[#a99bff]' : ''}`}>
        {warn && value !== '—' ? '⚠ ' : ''}
        {value}
      </p>
      <p className={`mt-1 line-clamp-2 leading-tight text-[11px] ${accent ? 'text-white/60' : 'text-mute'}`}>{sub}</p>
    </div>
  );
}

export function ChartCard({ i, title, legend, children }: { i: number; title: string; legend: React.ReactNode; children: React.ReactNode }) {
  return (
    <section style={{ '--i': i } as React.CSSProperties} className="rounded-[24px] bg-bone-2 p-4 shadow-[0_1px_0_var(--color-line)]">
      <h2 className="text-lg font-black uppercase [font-stretch:120%]">{title}</h2>
      <div className="mt-1 mb-3">{legend}</div>
      {children}
    </section>
  );
}

export function LegendStroke({ color, dash, opacity = 1 }: { color: string; dash?: string; opacity?: number }) {
  return (
    <svg width="16" height="4" aria-hidden>
      <line x1="1" y1="2" x2="15" y2="2" stroke={color} strokeOpacity={opacity} strokeWidth="2" strokeDasharray={dash} strokeLinecap="round" />
    </svg>
  );
}
