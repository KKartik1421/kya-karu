/**
 * A guide's own page on the website (ADR 0039), opened from "Meet the squad": who they are, how
 * they're built, what they do, a normal day with them, and exactly what they can and can't see.
 * One page per guide in the registry (ADR 0011); the words live in lib/guide-profiles.ts.
 */
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SHERU, isOpenable, visibleFeatures, type Feature, type Guide } from '@kyakaru/core';
import { SiteFooter } from '@/components/site/site-footer';
import { SiteFx } from '@/components/site/site-fx';
import { SiteMotion } from '@/components/site/site-motion';
import { REEL_VISUALS } from '@/components/site/reel-visuals';
import { forEdition } from '@/lib/edition';
import { GUIDE_PROFILES } from '@/lib/guide-profiles';
import { GUIDE_COLORS, GUIDE_MEDIA } from '@/lib/mascots';

export const dynamicParams = false;

interface Entry {
  readonly guide: Guide;
  readonly feature?: Feature;
  readonly role: string;
  readonly highlights: readonly string[];
  readonly live: boolean;
  readonly badge: string;
}

const SHERU_HIGHLIGHTS = ['One chat for all of hostel life', 'A morning brief: classes, bunks, deadlines, money left', 'Sends you to the right guide'];

function squad(): Entry[] {
  return [
    { guide: SHERU, role: 'Leads the squad', highlights: SHERU_HIGHLIGHTS, live: false, badge: 'Leader' },
    ...visibleFeatures().map((f) => forEdition(f)).map((f) => ({
      guide: f.guide,
      feature: f,
      role: f.name,
      highlights: f.highlights,
      live: isOpenable(f),
      badge: isOpenable(f) ? 'Live now' : `Phase ${f.phase}`,
    })),
  ];
}

export function generateStaticParams() {
  return squad().map((e) => ({ guide: e.guide.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ guide: string }> }): Promise<Metadata> {
  const { guide } = await params;
  const e = squad().find((x) => x.guide.id === guide);
  if (!e) return {};
  return {
    title: { absolute: `${e.guide.name} ${e.guide.emoji} · ${e.role} · KYA KARU?` },
    description: GUIDE_PROFILES[guide]?.what[0] ?? `${e.guide.name}, ${e.role}.`,
  };
}

export default async function GuidePage({ params }: { params: Promise<{ guide: string }> }) {
  const { guide: id } = await params;
  const all = squad();
  const at = all.findIndex((x) => x.guide.id === id);
  const e = all[at];
  const p = GUIDE_PROFILES[id];
  if (!e || !p) notFound();
  const g = e.guide;
  const color = GUIDE_COLORS[id] ?? '#5b3df5';
  const media = GUIDE_MEDIA[id];
  const visuals = REEL_VISUALS[id] ?? [];
  const prev = all[(at - 1 + all.length) % all.length]!;
  const next = all[(at + 1) % all.length]!;
  const he = e.live ? '' : ' (the plan)';

  return (
    <div className="relative" style={{ '--g': color } as React.CSSProperties}>
      <SiteMotion jump={false} />
      <SiteFx />
      <div aria-hidden className="pointer-events-none fixed inset-0 z-[59] shadow-[inset_0_0_220px_rgb(60_52_44/0.22)]" />

      {/* top bar */}
      <header className="fixed inset-x-0 top-0 z-40 flex items-center justify-between gap-3 px-4 py-3 md:px-12 md:py-4">
        <Link href="/#squad" data-magnetic className="flex items-center gap-2 rounded-full bg-white/60 py-2 pr-4 pl-2 text-[12px] font-black tracking-[.18em] uppercase backdrop-blur-md transition hover:bg-white/90">
          <span className="grid size-7 place-items-center rounded-full bg-ink text-white">←</span>
          <span className="whitespace-nowrap">
            <span className="max-sm:hidden">The </span>squad
          </span>
        </Link>
        <Link href="/" className="text-[15px] font-black tracking-[-.02em] uppercase [font-stretch:125%] max-sm:hidden">
          Kya karu<span className="text-indigo">?</span>
        </Link>
        <Link href="/home" data-magnetic className="flex items-center gap-2 rounded-full bg-white/60 py-2 pr-2 pl-4 text-[12px] font-black tracking-[.18em] uppercase backdrop-blur-md transition hover:bg-white/90">
          <span className="whitespace-nowrap">
            Open<span className="max-sm:hidden"> the app</span>
          </span>
          <span className="grid size-7 place-items-center rounded-full bg-indigo text-white">↗</span>
        </Link>
      </header>

      {/* hero */}
      <section className="relative overflow-hidden px-5 pt-24 pb-16 md:px-12 md:pt-28 md:pl-28">
        <p aria-hidden className="pointer-events-none absolute -top-[2vw] right-0 left-0 text-center text-[clamp(110px,26vw,420px)] leading-none font-black tracking-[-.05em] text-transparent uppercase select-none [font-stretch:125%] [-webkit-text-stroke:1.5px_rgb(11_11_11/0.07)]">
          {g.name}
        </p>
        <div className="relative grid items-center gap-10 md:grid-cols-[1.05fr_.95fr]">
          <div>
            <div className="flex flex-wrap items-center gap-2 animate-[rise_.8s_cubic-bezier(.16,1,.3,1)_both]">
              <span className={`rounded-full px-3 py-1 text-[10px] font-black tracking-[.2em] uppercase ${e.live ? 'bg-indigo text-white' : 'bg-white/80'}`}>{e.badge}</span>
              <span className="text-[11px] font-bold tracking-[.25em] text-mute uppercase">
                {g.animal} · {e.role}
              </span>
            </div>
            <h1 className="mt-4 text-[clamp(64px,11vw,170px)] leading-[.85] font-black tracking-[-.03em] uppercase [font-stretch:125%]">
              <span className="block overflow-hidden pb-[.04em]">
                <span className="block animate-[lineUp_1s_cubic-bezier(.16,1,.3,1)_.1s_both]">{g.name}</span>
              </span>
            </h1>
            <span aria-hidden className="mt-3 block h-[6px] w-28 origin-left rounded-full bg-[var(--g)] animate-[growX_1s_cubic-bezier(.16,1,.3,1)_.4s_both]" />
            <p className="mt-6 max-w-[30ch] text-[clamp(20px,2vw,28px)] leading-[1.15] font-black animate-[rise_.8s_cubic-bezier(.16,1,.3,1)_.45s_both]">{p.hello}</p>
            <p className="mt-4 max-w-[52ch] text-[15px] leading-relaxed text-ink/70 animate-[rise_.8s_cubic-bezier(.16,1,.3,1)_.55s_both]">{e.feature?.tagline ?? 'Ask “kya karu?” and the right guide steps in.'}</p>
            <div className="mt-7 flex flex-wrap items-center gap-3 animate-[rise_.8s_cubic-bezier(.16,1,.3,1)_.65s_both]">
              {e.live && e.feature ? (
                <Link href={e.feature.route} data-magnetic className="group inline-flex items-center gap-3 rounded-full bg-ink py-2 pr-2 pl-5 text-[12px] font-black tracking-[.18em] text-white uppercase">
                  Try {g.name} now
                  <span className="grid size-9 place-items-center rounded-full bg-indigo transition-transform duration-500 group-hover:rotate-45">↗</span>
                </Link>
              ) : (
                <Link href="/#roadmap" data-magnetic className="group inline-flex items-center gap-3 rounded-full bg-ink py-2 pr-2 pl-5 text-[12px] font-black tracking-[.18em] text-white uppercase">
                  {e.feature ? `Arrives in Phase ${e.feature.phase}` : 'Coming as the squad grows'}
                  <span className="grid size-9 place-items-center rounded-full bg-white/15">→</span>
                </Link>
              )}
              <a href="#access" className="text-[12px] font-black tracking-[.18em] uppercase underline decoration-[var(--g)] decoration-2 underline-offset-4">
                What can {g.name} see?
              </a>
            </div>
          </div>

          <div className="relative mx-auto aspect-[9/14] h-[min(78svh,680px)] max-w-full max-md:h-[min(64svh,520px)]">
            <div aria-hidden className="absolute inset-[8%] rounded-full opacity-40 blur-3xl animate-[breathe_6s_ease-in-out_infinite]" style={{ background: `radial-gradient(circle at 40% 35%, #fff, ${color} 55%, transparent 72%)` }} />
            {media?.loop ? (
              <div className="absolute inset-0 mix-blend-multiply [filter:brightness(1.18)_contrast(1.06)] [mask-image:linear-gradient(90deg,transparent,#000_16%,#000_84%,transparent),linear-gradient(180deg,#000_80%,transparent)] [mask-composite:intersect]">
                <video src={media.loop} poster={media.poster} autoPlay muted loop playsInline className="size-full object-cover motion-reduce:hidden" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {media.poster && <img src={media.poster} alt="" className="hidden size-full object-cover motion-reduce:block" />}
              </div>
            ) : media?.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={media.image} alt={`${g.name} the ${g.animal.toLowerCase()}`} className="absolute inset-0 size-full object-contain mix-blend-multiply" />
            ) : (
              <span className="absolute inset-0 grid place-items-center text-[clamp(140px,22vw,260px)] drop-shadow-[0_30px_30px_rgb(0_0_0/0.2)] animate-[bob_5s_ease-in-out_infinite]">{g.emoji}</span>
            )}
          </div>
        </div>
      </section>

      <div className="relative z-10 bg-bone">
        {/* 01 who */}
        <Block n="01" title={[`Who is`, `${g.name}?`]}>
          <div className="grid gap-4 md:grid-cols-[1fr_1fr]">
            {p.what.map((w, i) => (
              <p key={w} data-reveal style={{ '--d': `${i * 90}ms` } as React.CSSProperties} className={`reveal text-[clamp(18px,1.6vw,22px)] leading-snug font-bold ${i === 0 ? 'md:col-span-2 md:text-[clamp(22px,2.2vw,32px)] md:leading-tight' : 'text-ink/75'}`}>
                {w}
              </p>
            ))}
          </div>
        </Block>

        {/* 02 built */}
        <Block n="02" title={[`How ${g.name}`, `is built${he}`]} text="Not a brain trained from scratch. A ready-made AI with our rules, our maths and our personality on top.">
          <ol className="grid gap-3 md:grid-cols-3">
            {p.built.map((b, i) => (
              <li key={b.title} data-reveal style={{ '--d': `${i * 110}ms` } as React.CSSProperties} className="reveal group">
                <div className={`relative h-full overflow-hidden rounded-[28px] p-6 transition-transform duration-700 ease-[cubic-bezier(.16,1,.3,1)] group-hover:-translate-y-2 ${i === 0 ? 'bg-ink text-white' : i === 1 ? 'bg-indigo text-white' : 'bg-white'}`}>
                  <span aria-hidden className="absolute -right-4 -bottom-8 text-[140px] leading-none font-black opacity-10 [font-stretch:125%]">{i + 1}</span>
                  <p className="text-[11px] font-black tracking-[.25em] uppercase opacity-60">Layer {i + 1}</p>
                  <h3 className="mt-2 text-[24px] leading-none font-black uppercase [font-stretch:118%]">{b.title}</h3>
                  <p className="relative mt-3 text-[15px] leading-relaxed opacity-85">{b.text}</p>
                </div>
              </li>
            ))}
          </ol>
          <p data-reveal className="reveal mt-6 max-w-[60ch] text-[15px] text-ink/70">
            Think of it like this: <b className="text-ink">the AI is the ears, our code is the brain.</b> The AI only works out what you meant; every number and every change comes from KYA KARU&apos;s own tested code.
          </p>
        </Block>

        {/* 03 can do */}
        <Block n="03" title={[`What ${g.name}`, e.live ? 'can do' : 'will do']}>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {e.highlights.map((h, i) => (
              <li key={h} data-reveal style={{ '--d': `${(i % 3) * 80}ms` } as React.CSSProperties} className="reveal group">
                <div className="flex h-full flex-col overflow-hidden rounded-[26px] bg-white/70 p-5 transition-[transform,background-color] duration-700 ease-[cubic-bezier(.16,1,.3,1)] group-hover:-translate-y-1.5 group-hover:bg-white">
                  <span className="text-[12px] font-black tracking-[.3em] text-ink/45">{String(i + 1).padStart(2, '0')}</span>
                  {visuals[i] && <div className="my-4 grid min-h-[150px] place-items-center rounded-2xl bg-[color-mix(in_srgb,var(--g)_16%,white)] p-3 [&>*]:scale-[.88]">{visuals[i]}</div>}
                  <p className="mt-auto pt-2 text-[19px] leading-tight font-black">{h}</p>
                </div>
              </li>
            ))}
          </ul>
        </Block>

        {/* 04 a normal day */}
        <Block n="04" title={[`A normal day`, `with ${g.name}`]} text={e.live ? 'How he actually helps a regular hosteler.' : 'How it will help a regular hosteler.'}>
          <ol className="relative ml-3 border-l-2 border-dashed border-ink/15">
            {p.day.map((d, i) => (
              <li key={d.when} data-reveal style={{ '--d': `${i * 70}ms` } as React.CSSProperties} className="reveal relative pb-7 pl-8 last:pb-0">
                <span aria-hidden className="absolute top-1 -left-[9px] size-4 rounded-full border-4 border-bone bg-[var(--g)]" />
                <p className="text-[11px] font-black tracking-[.25em] text-mute uppercase">{d.when}</p>
                <p className="mt-1 max-w-[62ch] text-[17px] leading-snug font-bold">{d.text}</p>
              </li>
            ))}
          </ol>
        </Block>

        {/* 05 access */}
        <Block id="access" n="05" title={[`What ${g.name}`, 'can and can’t see']} text={e.live ? 'Everything stays on your phone. Here is exactly what he uses.' : 'The plan, following the same rules as Bunty.'}>
          <div className="grid gap-3 md:grid-cols-2">
            <div data-reveal className="reveal rounded-[28px] bg-white p-6">
              <h3 className="flex items-center gap-3 text-[20px] font-black uppercase [font-stretch:115%]">
                <span className="grid size-9 place-items-center rounded-full bg-indigo text-white">✓</span>
                {e.live ? 'Can see' : 'Will see'}
              </h3>
              <ul className="mt-4 space-y-3">
                {p.canSee.map((c) => (
                  <li key={c} className="flex gap-3 text-[15px] leading-snug">
                    <span className="mt-0.5 text-indigo">✓</span>
                    {c}
                  </li>
                ))}
              </ul>
            </div>
            <div data-reveal style={{ '--d': '100ms' } as React.CSSProperties} className="reveal rounded-[28px] bg-ink p-6 text-white">
              <h3 className="flex items-center gap-3 text-[20px] font-black uppercase [font-stretch:115%]">
                <span className="grid size-9 place-items-center rounded-full bg-white text-ink">✕</span>
                {e.live ? 'Can’t see' : 'Won’t see'}
              </h3>
              <ul className="mt-4 space-y-3">
                {p.cantSee.map((c) => (
                  <li key={c} className="flex gap-3 text-[15px] leading-snug text-white/85">
                    <span className="mt-0.5 text-white/50">✕</span>
                    {c}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Block>

        {/* 06 say */}
        {p.say && (
          <Block n="06" title={['Just say it.', `${g.name} gets it.`]} text="Type it or tap the 🎤. English, Hindi or Hinglish.">
            <ul className="flex flex-wrap gap-2">
              {p.say.map((s, i) => (
                <li key={s} data-reveal style={{ '--d': `${i * 50}ms` } as React.CSSProperties} className="reveal group">
                  <span className="inline-block rounded-full rounded-bl-md bg-white px-4 py-2.5 text-[15px] font-bold shadow-[0_8px_24px_rgb(11_11_11/0.06)] transition-transform duration-500 group-hover:-translate-y-1 group-hover:-rotate-1">“{s}”</span>
                </li>
              ))}
            </ul>
          </Block>
        )}

        {/* more of the squad */}
        <nav aria-label="More of the squad" className="grid gap-3 px-5 py-16 sm:grid-cols-2 md:px-12 md:pl-28">
          {[
            { e: prev, dir: '← Previous' },
            { e: next, dir: 'Next →' },
          ].map(({ e: o, dir }) => (
            <Link
              key={dir}
              href={`/guides/${o.guide.id}`}
              className="group block"
            >
              <span className={`relative flex items-center gap-4 overflow-hidden rounded-[28px] bg-white/60 p-5 transition-[transform,background-color] duration-700 ease-[cubic-bezier(.16,1,.3,1)] group-hover:-translate-y-1.5 group-hover:bg-white ${dir.startsWith('Next') ? 'sm:flex-row-reverse sm:text-right' : ''}`}>
              <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-full text-4xl transition-transform duration-700 group-hover:scale-110" style={{ background: `${GUIDE_COLORS[o.guide.id] ?? '#5b3df5'}26` }}>
                {GUIDE_MEDIA[o.guide.id]?.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={GUIDE_MEDIA[o.guide.id]!.image} alt="" className="size-full object-cover object-[50%_14%] mix-blend-multiply" />
                ) : (
                  o.guide.emoji
                )}
              </span>
              <span>
                <span className="block text-[11px] font-black tracking-[.25em] text-mute uppercase">{dir}</span>
                <span className="block text-[28px] leading-none font-black uppercase [font-stretch:120%]">{o.guide.name}</span>
                <span className="block text-[13px] font-bold text-ink/60">{o.role}</span>
              </span>
              </span>
            </Link>
          ))}
        </nav>

        <SiteFooter features={visibleFeatures()} />
      </div>
    </div>
  );
}

function Block({ n, title, text, id, children }: { n: string; title: [string, string]; text?: string; id?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 px-5 py-14 md:px-12 md:py-20 md:pl-28">
      <div className="mb-8 grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
        <div>
          <p className="text-[11px] font-medium tracking-[.35em] text-mute">{n} /</p>
          <h2 data-reveal className="reveal mt-3 text-[clamp(34px,4.4vw,64px)] leading-[.92] font-black tracking-[-.025em] uppercase [font-stretch:125%]">
            {title[0]}
            <br />
            <span className="text-indigo">{title[1]}</span>
          </h2>
        </div>
        {text && <p className="max-w-[40ch] text-[15px] leading-relaxed text-ink/70">{text}</p>}
      </div>
      {children}
    </section>
  );
}
