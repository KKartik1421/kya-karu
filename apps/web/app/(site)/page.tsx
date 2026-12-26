import type { Metadata } from 'next';
import Link from 'next/link';
import { SHERU, isOpenable, visibleFeatures, type Feature } from '@kyakaru/core';
import { SheruStage } from '@/components/site/sheru-stage';
import { SiteMenu } from '@/components/site/site-menu';
import { SiteMotion } from '@/components/site/site-motion';
import { SquadTrack, type SquadCard } from '@/components/site/squad-track';
import { FeatureReel } from '@/components/site/feature-reel';
import { SiteFx } from '@/components/site/site-fx';
import { SiteIntro } from '@/components/site/site-intro';
import { VelocityMarquee } from '@/components/site/velocity-marquee';
import { GUIDE_MEDIA } from '@/lib/mascots';
import { SiteFooter as Footer } from '@/components/site/site-footer';
import { BuntyExtensionCard } from '@/components/bunty-extension-card';
import { DOWNLOAD, TELEGRAM, forDownload, forEdition } from '@/lib/edition';
import { TelegramShowcase } from '@/components/site/telegram-showcase';


export const metadata: Metadata = {
  title: { absolute: 'KYA KARU? · College में हूँ, अब क्या करूँ?' },
  description: 'A student helper for hostelers: exact attendance and safe bunks, exam and trip-home planning, and a squad of guides for money, study, your future (internships, jobs, hackathons, exams), food and wellbeing.',
};

/**
 * The website homepage (ADR 0035), in the design 1 style (ADR 0008): scroll-driven Sheru stage,
 * left-middle menu, squad cards, and copy that says plainly what KYA KARU is. Every feature,
 * guide and phase comes from the registry (ADR 0011), so new features show up here on their own.
 */
export default function SitePage() {
  const features = visibleFeatures().map((f) => forEdition(f));
  const live = features.filter(isOpenable);
  const phases = [...new Set(features.map((f) => f.phase))].sort((a, b) => a - b);
  const cards: SquadCard[] = [
    {
      id: SHERU.id,
      emoji: SHERU.emoji,
      name: SHERU.name,
      animal: SHERU.animal,
      role: 'Leads the squad · Ask Sheru',
      tagline: 'Ask “kya karu?” and the right guide steps in.',
      highlights: ['One chat for all of hostel life', 'A morning brief: classes, bunks, deadlines', 'Sends you to the right guide'],
      badge: 'Leader',
      live: false,
      href: '/guides/sheru',
      ...GUIDE_MEDIA[SHERU.id],
      tint: TINTS[0]!,
    },
    ...features.map((f, i) => ({
      id: f.id,
      emoji: f.guide.emoji,
      name: f.guide.name,
      animal: f.guide.animal,
      role: f.name,
      tagline: f.tagline,
      highlights: f.highlights,
      badge: isOpenable(f) ? 'Live now' : `Phase ${f.phase}`,
      live: isOpenable(f),
      href: `/guides/${f.guide.id}`,
      ...GUIDE_MEDIA[f.guide.id],
      tint: TINTS[(i + 1) % TINTS.length]!,
    })),
  ];

  return (
    <div className="relative">
      <SiteIntro />
      <SiteMotion />
      <SiteFx />
      <SiteMenu />
      {/* soft vignette, like design 1 */}
      <div aria-hidden className="pointer-events-none fixed inset-0 z-[59] shadow-[inset_0_0_220px_rgb(60_52_44/0.22)]" />

      <SheruStage pitches={features.map((f) => ({ emoji: f.guide.emoji, name: f.guide.name, pitch: f.pitch }))} squad={[SHERU, ...features.map((f) => f.guide)].map((g) => ({ name: g.name, emoji: g.emoji, image: GUIDE_MEDIA[g.id]?.image }))} />

      {/* Solid from here on, so the pinned Sheru scene slides under it (design 1). */}
      <div className="relative z-10 bg-bone">
      <VelocityMarquee items={QUESTIONS} />

      {live.map((f, i) => (
        <LiveFeature key={f.id} f={f} anchor={i === 0 ? 'bunty' : f.guide.id} />
      ))}
      {/* What each guide does: opens on the live guide, the name switches to any other (ADR 0035) */}
      {live[0] && (
        <FeatureReel
          initial={live[0].guide.id}
          guides={features.map((f) => ({ id: f.guide.id, name: f.guide.name, emoji: f.guide.emoji, highlights: f.highlights, ...(f.details ? { details: f.details } : {}), href: f.route, live: isOpenable(f), phase: f.phase }))}
        />
      )}

      {/* Bunty outside the app: Telegram on the phone (ADR 0056), the extension in the browser (ADR 0051, 0052) */}
      {TELEGRAM && (
      <section id="extension" className="px-5 py-16 md:pr-12 md:pl-28">
        <div data-reveal className="reveal mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-medium tracking-[.35em] text-mute [font-stretch:125%]">BUNTY BAHAR BHI /</p>
            <h2 className="mt-3 text-[clamp(30px,4vw,56px)] leading-[.9] font-black tracking-[-.025em] uppercase [font-stretch:125%]">
              <SplitLines lines={['App band ho,', 'Bunty chalu.']} />
            </h2>
          </div>
          <p className="max-w-[40ch] text-[15px] leading-[1.45] text-[#55514b]">{DOWNLOAD ? 'Bunty reaches you with KYA KARU closed.' : 'Two ways Bunty reaches you with KYA KARU closed.'} Your plan comes when you choose: the night before, in the morning, or before your first class.</p>
        </div>
        <div className="space-y-5">
          <div data-reveal className="reveal">
            <TelegramShowcase />
          </div>
          {!DOWNLOAD && (
            <div data-reveal className="reveal">
              <BuntyExtensionCard variant="site" />
            </div>
          )}
        </div>
      </section>
      )}

      <WholePackage features={features} />
      <WhyNotCalendar />
      <JustAHelper />

      <section id="squad" className="bg-[linear-gradient(#e9e6e1,#f1efec_60%,#f4f3f1)] pt-16 pb-14 md:pt-24 md:pb-20">
        <SectionHead n="06" title={['The', 'squad']} text={`${SHERU.name} leads. Each guide runs one part of hostel life. More join every phase, and they all live in one app.`} />
        <SquadTrack cards={cards} />
      </section>

      <section id="roadmap" className="px-5 py-16 md:py-24 md:pr-12 md:pl-28">
        <SectionHead n="07" title={['Survive college.', 'Build your future.']} text="We start with the question you ask every morning, then add one guide at a time." flush />
        <ol className="mt-12 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {phases.map((p, i) => {
            const inPhase = features.filter((f) => f.phase === p);
            const now = inPhase.some(isOpenable);
            return (
              <li
                key={p}
                data-reveal
                style={{ '--d': `${i * 90}ms` } as React.CSSProperties}
                className={`reveal relative overflow-hidden rounded-[24px] p-5 ${now ? 'bg-ink text-white' : 'bg-bone-2 shadow-[0_1px_0_var(--color-line)]'}`}
              >
                {now && <span aria-hidden className="pointer-events-none absolute -top-10 -right-10 size-32 rounded-full bg-indigo/60 blur-2xl animate-pulse" />}
                <p className={`relative text-[10px] font-bold tracking-[.3em] uppercase ${now ? 'text-white/60' : 'text-mute'}`}>{now ? `Now · Phase ${p}` : `Phase ${p}`}</p>
                <ul className="relative mt-3 space-y-2">
                  {inPhase.map((f) => (
                    <li key={f.id} className="flex items-center gap-2.5">
                      <span className="text-2xl">{f.guide.emoji}</span>
                      <span>
                        <span className="block leading-tight font-black">{f.name}</span>
                        <span className={`text-xs ${now ? 'text-white/60' : 'text-mute'}`}>with {f.guide.name}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
          <li data-reveal style={{ '--d': `${phases.length * 90}ms` } as React.CSSProperties} className="reveal rounded-[24px] border-2 border-dashed border-ink/15 p-5">
            <p className="text-[10px] font-bold tracking-[.3em] text-mute uppercase">Version 2</p>
            <p className="mt-3 leading-tight font-black">Your campus community</p>
            <p className="mt-1 text-xs text-mute">Share timetables with your class, seniors&apos; exam schedules, the whole squad together.</p>
          </li>
        </ol>
      </section>

      <section id="ask" className="relative overflow-hidden bg-indigo px-5 py-24 text-white md:pr-12 md:pl-28">
        <WaveClip />
        <p className="relative text-[11px] font-medium tracking-[.35em] text-white/60">STILL CONFUSED?</p>
        <h2 className="relative mt-4 text-[clamp(40px,8vw,120px)] leading-[.88] font-black tracking-[-.03em] uppercase [font-stretch:125%]">
          <span className="font-dev block normal-case">College में हूँ,</span>
          <span className="font-dev block normal-case">अब क्या करूँ?</span>
          <span className="block text-ink">Ask Sheru.</span>
        </h2>
        <div className="relative mt-10 flex flex-wrap gap-3">
          <span data-magnetic className="inline-block transition-transform duration-300 ease-out">
            <Link href="/home" className="group flex items-center gap-3 rounded-full bg-white py-2 pr-2 pl-6 font-black tracking-wider text-ink uppercase transition-transform hover:scale-105">
              Open KYA KARU
              <span className="grid size-10 place-items-center rounded-full bg-ink text-white transition-transform duration-500 group-hover:rotate-45">↗</span>
            </Link>
          </span>
          {live[0] && (
            <Link href={`${live[0].route}/setup`} className="rounded-full border-2 border-white/40 px-6 py-3.5 font-black tracking-wider uppercase transition-colors hover:border-white hover:bg-white/10">
              Set up {live[0].guide.name} in 2 min
            </Link>
          )}
        </div>
      </section>

      <Footer features={features} />
      </div>
    </div>
  );
}

/** Sheru waving: a short close-up loop, paused for reduced motion. */
function WaveClip() {
  return (
    <div aria-hidden className="pointer-events-none absolute -right-6 -bottom-6 size-[min(46vw,420px)] overflow-hidden rounded-full opacity-90 ring-8 ring-white/15 max-md:size-40 max-md:-right-8">
      <video src="/mascots/sheru-wave.mp4" poster="/mascots/sheru.webp" muted loop playsInline autoPlay preload="metadata" className="size-full object-cover motion-reduce:hidden" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/mascots/sheru.webp" alt="" className="hidden size-full object-cover object-top motion-reduce:block" />
    </div>
  );
}

/* Card backgrounds for the squad, warm studio tones that sit on the bone background. */
const TINTS = ['#d9cfc2', '#cfd5e6', '#e3d6c8', '#d4dcd0', '#dcd3e4', '#e6d9cf', '#d0d9de', '#e2dccb'];

function SectionHead({ n, title, text, flush = false }: { n: string; title: [string, string]; text: string; flush?: boolean }) {
  return (
    <div data-reveal className={`reveal ${flush ? '' : 'px-5 md:pr-12 md:pl-28'}`}>
      <p className="text-[11px] font-medium tracking-[.35em] text-mute [font-stretch:125%]">{n} /</p>
      <h2 className="mt-4 text-[clamp(34px,4.4vw,64px)] leading-[.9] font-black tracking-[-.025em] uppercase [font-stretch:125%]">
        <SplitLines lines={title} />
      </h2>
      <p className="mt-5 max-w-[46ch] text-[15px] leading-[1.45] text-[#55514b]">{text}</p>
    </div>
  );
}

const QUESTIONS = [
  'Aaj class jaun ya nahi?',
  'Kitne bunk bache hain?',
  'Sir aaj aaye hi nahi',
  'Exams kab khatam honge?',
  'Ghar ki ticket kab book karun?',
  'Paise kahan gaye?',
  'Notes kisse maangu?',
  'Internship kaise milegi?',
];

/** Words rise out of a mask one by one when the heading scrolls in (`.reveal.in`). */
function SplitLines({ lines }: { lines: readonly string[] }) {
  let n = 0;
  return (
    <>
      {lines.map((line, li) => (
        <span key={li} className="block">
          {line.split(' ').map((w, wi, all) => (
            <span key={wi} className={`split-w inline-block overflow-hidden pb-[.06em] align-bottom ${wi < all.length - 1 ? 'mr-[.24em]' : ''}`}>
              <span style={{ '--i': n++ } as React.CSSProperties} className="inline-block">
                {w}
              </span>
            </span>
          ))}
        </span>
      ))}
    </>
  );
}

/** Soft edges so a clip's studio backdrop melts into the page. */
const FEATHER: React.CSSProperties = {
  maskImage: 'radial-gradient(ellipse 50% 50% at 50% 48%, #000 62%, transparent 100%)',
  WebkitMaskImage: 'radial-gradient(ellipse 50% 50% at 50% 48%, #000 62%, transparent 100%)',
};

function LiveFeature({ f, anchor }: { f: Feature; anchor: string }) {
  const media = GUIDE_MEDIA[f.guide.id];
  return (
    <>
      <section id={anchor} className="relative overflow-hidden px-5 pt-28 pb-10 md:pr-12 md:pl-28">
        {/* the guide's name, huge and outlined, behind everything */}
        <p
          aria-hidden
          className="pointer-events-none absolute top-16 -right-[2vw] text-[24vw] leading-none font-black text-transparent uppercase select-none [-webkit-text-stroke:1.5px_rgb(11_11_11/0.07)] [font-stretch:125%]"
        >
          {f.guide.name}
        </p>
        <div className="relative grid gap-6 lg:grid-cols-[1.05fr_.95fr] lg:items-center">
          <div>
            <div data-reveal className="reveal">
              <p className="flex items-center gap-2 text-[11px] font-medium tracking-[.35em] text-mute [font-stretch:125%]">
                02 / LIVE NOW · WITH {f.guide.name.toUpperCase()}
                <span className="rounded-full bg-skip/15 px-2 py-0.5 text-[9px] font-black tracking-[.2em] text-skip">● BETA</span>
              </p>
              <h2 className="mt-4 text-[clamp(40px,6vw,96px)] leading-[.86] font-black tracking-[-.03em] uppercase [font-stretch:125%]">
                <SplitLines lines={['Aaj class', 'jaun ya']} />
                <span className="split-w block overflow-hidden pb-[.06em]">
                  <span style={{ '--i': 4 } as React.CSSProperties} className="inline-block text-indigo">
                    nahi?
                  </span>
                </span>
              </h2>
              <p className="mt-6 max-w-[46ch] text-[16px] leading-[1.45] text-[#55514b]">
                {f.guide.name} knows your timetable, your exams, your holidays and the target <b>you</b> picked. He plans every class for the week and the whole semester, and redoes the plan the moment you mark one. {TELEGRAM ? 'He even texts you on Telegram. ' : ''}Tap the 🎤 and just say{' '}
                <i className="font-dev not-italic">“aaj sir nahi aaye”</i>. {f.tagline}
              </p>
            </div>
            <dl data-reveal className="reveal mt-9 grid max-w-lg grid-cols-3 gap-4 border-y border-line py-5">
              {[
                { n: 60, s: '+', l: 'Hinglish phrases he gets' },
                { n: 48, s: '', l: 'Holidays & festivals a year' },
                { n: 1, s: '', l: 'Plan for the whole semester, live' },
              ].map((x) => (
                <div key={x.l}>
                  <dt className="sr-only">{x.l}</dt>
                  <dd className="text-[clamp(34px,4vw,56px)] leading-none font-black tabular-nums [font-stretch:125%]">
                    <span data-count={x.n}>{x.n}</span>
                    <span className="text-indigo">{x.s}</span>
                  </dd>
                  <p className="mt-2 text-[11px] leading-tight font-bold tracking-[.12em] text-mute uppercase">{x.l}</p>
                </div>
              ))}
            </dl>
            <div data-reveal className="reveal mt-9 flex flex-wrap gap-3">
              <span data-magnetic className="inline-block transition-transform duration-300 ease-out">
                <Link href={f.route} className="group flex items-center gap-3 rounded-full bg-ink py-1.5 pr-1.5 pl-5 text-sm font-black tracking-wider text-white uppercase transition-transform hover:scale-105">
                  Open {f.guide.name}
                  <span className="grid size-9 place-items-center rounded-full bg-indigo transition-transform duration-500 group-hover:rotate-45">↗</span>
                </Link>
              </span>
              <span data-magnetic className="inline-block transition-transform duration-300 ease-out">
                <Link href={`${f.route}/setup`} className="block rounded-full bg-white/60 px-5 py-3 text-sm font-black tracking-wider uppercase transition-colors hover:bg-white">
                  Try it with sample data
                </Link>
              </span>
            </div>
          </div>

          {/* The guide in person, with the app floating in front */}
          <div data-reveal className="reveal relative mx-auto h-[min(80vh,720px)] w-full max-w-[560px] max-lg:h-[560px]">
            <div className="absolute top-1/2 left-[56%] size-[75%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,#a596ff,#5b3df5_45%,transparent_70%)] opacity-30 blur-3xl animate-[breathe_6s_ease-in-out_infinite]" />
            <div className="absolute inset-y-0 right-0 aspect-[9/16] max-w-full mix-blend-multiply [filter:brightness(1.18)_contrast(1.06)]" style={FEATHER}>
              {media?.loop ? (
                <>
                  <video src={media.loop} poster={media.poster} muted loop playsInline autoPlay preload="metadata" className="size-full object-cover motion-reduce:hidden" />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={media.poster ?? media.image} alt="" className="hidden size-full object-cover motion-reduce:block" />
                </>
              ) : (
                <span className="grid size-full place-items-center text-[160px]">{f.guide.emoji}</span>
              )}
            </div>
            <div data-tilt className="absolute bottom-[4%] left-0 w-[min(62%,290px)] origin-bottom-left transition-transform duration-200 ease-out will-change-transform max-md:w-[262px] max-md:scale-[.72]">
              <PhoneMock guide={f.guide.emoji} avatar={media?.image} />
            </div>
            <span className="absolute top-[10%] left-[4%] rounded-2xl bg-white px-3 py-2 text-[12px] font-black shadow-[0_14px_30px_rgb(11_11_11/0.12)] animate-bob">
              ⏰ 8:55 · uth ja!
            </span>
            <span style={{ animationDelay: '1.2s' }} className="absolute top-[38%] right-[2%] rounded-2xl bg-ink px-3 py-2 text-[12px] font-black text-white shadow-[0_14px_30px_rgb(11_11_11/0.2)] animate-bob">
              +1 safe bunk 😎
            </span>
          </div>
        </div>
      </section>
    </>
  );
}

function PhoneMock({ guide, avatar }: { guide: string; avatar?: string | undefined }) {
  const rows = [
    { t: '09:00', s: 'DBMS', d: '81% · 4 bunks left', v: 'Can skip', c: 'bg-skip/15 text-skip' },
    { t: '11:00', s: 'Operating Systems', d: '74% · below min', v: 'Must go', c: 'bg-must/15 text-must' },
    { t: '14:00', s: 'Maths III', d: '77% · 1 bunk left', v: 'Your call', c: 'bg-call/20 text-[#a86b00]' },
  ];
  return (
    <div className="rounded-[40px] bg-ink p-2.5 shadow-[0_40px_80px_rgb(60_52_44/0.4)]">
      <div className="overflow-hidden rounded-[31px] bg-bone p-3.5">
        <div className="flex justify-between text-[9px] font-bold">
          <span>9:41</span>
          <span>●●● 4G</span>
        </div>
        <div className="mt-2.5 flex items-center justify-between">
          <div>
            <p className="text-[8px] font-bold tracking-[.25em] text-mute uppercase">Mon, 21 Dec</p>
            <p className="text-xl leading-none font-black uppercase [font-stretch:125%]">Today</p>
          </div>
          {avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatar} alt="" className="size-9 rounded-full bg-white object-cover object-top" />
          ) : (
            <span className="grid size-9 place-items-center rounded-full bg-white text-lg">{guide}</span>
          )}
        </div>
        <div className="mt-2.5 rounded-[18px] bg-white p-3">
          <div className="flex items-end justify-between">
            <p className="text-4xl leading-none font-black tabular-nums">
              <span data-count="78">78</span>
              <span className="text-lg">%</span>
            </p>
            <p className="text-right text-2xl leading-none font-black text-indigo tabular-nums">
              <span data-count="6">6</span>
              <span className="block text-[7px] tracking-[.2em] text-mute uppercase">safe bunks</span>
            </p>
          </div>
          <div className="relative mt-2 h-1.5 rounded-full bg-ink/10">
            <div className="h-full w-[78%] origin-left rounded-full bg-ink animate-fill" />
            <span className="absolute -top-1 left-[75%] h-3.5 w-0.5 bg-must" />
          </div>
        </div>
        <ul className="mt-2.5 space-y-1.5">
          {rows.map((r) => (
            <li key={r.t} className="flex items-center gap-2 rounded-2xl bg-white/70 p-2">
              <span className="text-[9px] font-bold text-mute tabular-nums">{r.t}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[11px] font-black">{r.s}</span>
                <span className="block text-[8px] text-mute">{r.d}</span>
              </span>
              <span className={`rounded-full px-2 py-0.5 text-[8px] font-black whitespace-nowrap ${r.c}`}>{r.v}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2.5 flex items-start gap-2 rounded-2xl bg-ink p-2.5 text-[10px] font-bold text-white">
          <span className="animate-bob">{guide}</span> OS 74% pe hai. Uth ja, aaj jaana padega ⏰
        </p>
      </div>
    </div>
  );
}


/** Every guide, described the way Bunty is: what they'll do for you. Built from the registry (ADR 0011). */
function WholePackage({ features }: { features: readonly Feature[] }) {
  return (
    <section id="package" className="px-5 py-16 md:py-24 md:pr-12 md:pl-28">
      <div className="grid gap-10 lg:grid-cols-[1.1fr_.9fr] lg:items-end">
        <SectionHead n="03" title={['Not just attendance.', 'The whole package.']} text={`${SHERU.name} leads a squad of ${features.length} guides, one for every part of hostel life. ${features.filter(isOpenable).map((f) => f.guide.name).join(', ')} is live now; the rest join one phase at a time, in the same app.`} flush />
        <p data-reveal className="reveal max-w-[34ch] text-[clamp(20px,2vw,28px)] leading-[1.15] font-black uppercase [font-stretch:115%]">
          Bunks, money, study, career, food and your head. <span className="text-indigo">One squad. One app.</span>
        </p>
      </div>
      {/* On phones: one row to swipe, not seven screens to scroll */}
      <div className="mt-8 grid gap-3 sm:mt-12 sm:grid-cols-2 xl:grid-cols-3 max-sm:-mx-5 max-sm:flex max-sm:snap-x max-sm:snap-mandatory max-sm:overflow-x-auto max-sm:px-5 max-sm:pb-4 max-sm:[scrollbar-width:none] max-sm:pt-4">
        {features.map((f, i) => {
          const media = GUIDE_MEDIA[f.guide.id];
          const live = isOpenable(f);
          return (
            // Three layers so their motions never fight: reveal (scroll-in), float (idle drift), card (hover).
            // The hover is read on the outer frame, which never moves: a card that lifts out from under
            // a still cursor would otherwise drop back, lift again, and flicker.
            <div key={f.id} data-reveal className="reveal group max-sm:w-[82vw] max-sm:shrink-0 max-sm:snap-center" style={{ '--d': `${(i % 3) * 80}ms` } as React.CSSProperties}>
            <div className="h-full animate-[float_7s_ease-in-out_infinite] group-hover:[animation-play-state:paused] motion-reduce:animate-none" style={{ animationDelay: `${-i * 1.3}s` }}>
            <article
              style={{ background: PACK_TINTS[i % PACK_TINTS.length] }}
              className={`relative flex h-full flex-col overflow-hidden rounded-[28px] p-6 shadow-[0_2px_0_rgb(11_11_11/0.04)] transition-[transform,box-shadow] duration-700 ease-[cubic-bezier(.16,1,.3,1)] will-change-transform group-hover:-translate-y-3 group-hover:shadow-[0_30px_60px_-20px_rgb(11_11_11/0.28)] ${live ? 'ring-2 ring-indigo' : ''}`}
            >
              <span aria-hidden className="pointer-events-none absolute -top-16 -right-16 size-56 rounded-full bg-white/40 blur-2xl transition-transform duration-700 group-hover:scale-125" />
              <div className="relative flex items-start justify-between gap-3">
                <div>
                  <span className={`rounded-full px-2.5 py-1 text-[10px] font-black tracking-[.2em] uppercase ${live ? 'bg-indigo text-white' : 'bg-white/70 text-ink'}`}>
                    {live ? 'Live now' : `Phase ${f.phase}`}
                  </span>
                  <p className="mt-4 text-[10px] font-bold tracking-[.25em] text-ink/50 uppercase">{f.name}</p>
                  <h3 className="text-[clamp(30px,2.6vw,40px)] leading-none font-black uppercase [font-stretch:122%]">{f.guide.name}</h3>
                </div>
                <span className="relative grid size-20 shrink-0 place-items-center overflow-hidden rounded-full bg-white/60 text-5xl shadow-[inset_0_0_0_1px_rgb(11_11_11/0.06)] transition-transform duration-700 ease-[cubic-bezier(.16,1,.3,1)] group-hover:scale-110 group-hover:-rotate-3">
                  {media ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={media.image} alt="" className="size-full object-cover object-[50%_14%] mix-blend-multiply" />
                  ) : (
                    f.guide.emoji
                  )}
                </span>
              </div>
              <p className="relative mt-3 text-[15px] leading-snug font-bold">
                {f.guide.name} {f.pitch}.
              </p>
              <ul className="relative mt-4 space-y-2 border-t border-ink/10 pt-4 text-[14px] leading-snug">
                {f.highlights.slice(0, live ? 5 : 4).map((h) => (
                  <li key={h} className="flex gap-2">
                    <span className="text-indigo">✳</span>
                    {h}
                  </li>
                ))}
              </ul>
              {live && (
                <Link href={f.route} className="relative mt-5 inline-flex w-fit items-center gap-2 rounded-full bg-ink py-1.5 pr-1.5 pl-4 text-[12px] font-black tracking-wider text-white uppercase">
                  Try {f.guide.name}
                  <span className="grid size-7 place-items-center rounded-full bg-indigo">↗</span>
                </Link>
              )}
            </article>
            </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

const PACK_TINTS = ['#e4dcf9', '#e3d6c8', '#cfd5e6', '#d4dcd0', '#e6d9cf', '#dcd3e4', '#d0d9de'];

const ALL_COMPARE: [string, boolean][] = [
  ['Knows your college’s 75% rule, and your own target', false],
  ['Tells you if you can bunk today, per subject', false],
  ['Plans your bunks for the week and the whole semester', false],
  ['Indian holidays + your college’s own calendar', false],
  ['Reads your timetable photo from WhatsApp', false],
  ['“Aaj sir nahi aaye” and the class is marked', false],
  ['Predicts exams and when to book the train home', false],
  ['Warns you before a risky trip home', false],
  ['Texts your day’s plan on Telegram, at the time you pick', false],
  ['Mark a class in 3 taps from Telegram', false],
  ['Warns you the moment you bunk a must-go class', false],
  ['Syllabus over early? Freezes that subject’s % as final', false],
  ['HOD gives attendance for a seminar or fest: those days count', false],
  ['Bunked a month? Plans your way back, with a date', false],
  ['Teacher on leave for 2 weeks: drops just their classes', false],
  ['Teachers swapped slots: counts the class actually taught', false],
  ['A lenient prof’s subject kept apart, with your own aim', false],
  ['Pops up in your browser, even with the app closed', false],
  ['Asks if last year’s local holiday is on again', false],
  ['Plans your study hours and runs focus mode', false],
  ['Money, study, jobs, hackathons, exams, food and wellbeing in the same app', false],
  ['Shows when your class is', true],
];

const COMPARE = DOWNLOAD ? ALL_COMPARE.filter(([row]) => forDownload([row]).length > 0) : ALL_COMPARE;

/** Rows a phone shows before "more things Bunty does". */
const SHORT_COMPARE = 6;

const WHY = [
  { e: '🙋', t: 'It answers, not just reminds', s: 'A calendar pings you at 9. Bunty tells you if you can skip it, and what it does to your %. Same for money, exams and the trip home.' },
  { e: '🛺', t: 'Made for Indian colleges', s: 'The 75% rule, labs, Tatkal timings, local holidays, Hinglish. Things no global app knows about your hostel life.' },
  { e: '🦁', t: 'One squad for everything', s: 'Attendance today; money, study and focus, your future (internships, jobs, hackathons, exams), food and wellbeing next. One app instead of seven.' },
];

function WhyNotCalendar() {
  return (
    <section id="why" className="px-5 py-16 md:py-24 md:pr-12 md:pl-28">
      <div className="grid gap-12 lg:grid-cols-2 lg:items-end">
        <SectionHead n="04" title={['Not your average', 'calendar app.']} text="Google Calendar knows when DBMS is. It has no idea if you can skip it, whether your money lasts till the 30th, or when to book the train home. KYA KARU knows your numbers and does the maths for you." flush />
        <p data-reveal className="reveal max-w-[40ch] text-[clamp(20px,2vw,28px)] leading-[1.15] font-black uppercase [font-stretch:115%]">
          A calendar shows the plan. <span className="text-indigo">Sheru&apos;s squad tells you what to do with it.</span>
        </p>
      </div>
      <p data-reveal className="reveal mt-14 text-[11px] font-black tracking-[.3em] text-mute uppercase">Why you&apos;d actually use it</p>
      <div className="mt-4 grid gap-3 md:grid-cols-3 max-sm:-mx-5 max-sm:flex max-sm:snap-x max-sm:snap-mandatory max-sm:overflow-x-auto max-sm:px-5 max-sm:pb-4 max-sm:[scrollbar-width:none]">
        {WHY.map((w, i) => (
          <div
            key={w.t}
            data-reveal
            style={{ '--d': `${i * 80}ms` } as React.CSSProperties}
            className="reveal group relative overflow-hidden rounded-[24px] bg-ink p-6 text-white max-sm:w-[82vw] max-sm:shrink-0 max-sm:snap-center"
          >
            <span aria-hidden className="pointer-events-none absolute -right-8 -bottom-10 text-[120px] leading-none font-black text-white/[.06] transition-transform duration-700 group-hover:-translate-y-2 [font-stretch:125%]">
              {String(i + 1).padStart(2, '0')}
            </span>
            <span className="inline-block text-3xl transition-transform duration-500 group-hover:scale-125 group-hover:-rotate-12">{w.e}</span>
            <p className="relative mt-3 text-xl leading-tight font-black">{w.t}</p>
            <p className="relative mt-2 text-[14px] leading-snug text-white/65">{w.s}</p>
          </div>
        ))}
      </div>
      <div data-reveal className="reveal mt-12 overflow-hidden rounded-[28px] bg-bone-2 shadow-[0_1px_0_var(--color-line)]">
        <input type="checkbox" id="all-compare" className="peer sr-only" aria-label="Show the whole list" />
        <div className="grid grid-cols-[1fr_auto_auto] items-center gap-x-4 border-b border-line px-5 py-3 text-[10px] font-bold tracking-[.25em] text-mute uppercase md:gap-x-10">
          <span>What you need</span>
          <span className="w-16 text-center md:w-24">Calendar</span>
          <span className="w-16 text-center text-indigo md:w-24">KYA KARU</span>
        </div>
        {COMPARE.map(([row, cal], i) => (
          <div
            key={row}
            data-reveal
            style={{ '--d': `${i * 50}ms` } as React.CSSProperties}
            className={`reveal group grid grid-cols-[1fr_auto_auto] items-center gap-x-4 border-b border-line px-5 py-3.5 transition-colors last:border-0 hover:bg-white md:gap-x-10 ${i >= SHORT_COMPARE && !cal ? 'max-md:hidden max-md:peer-checked:grid' : ''}`}
          >
            <span className="text-[15px] leading-snug font-bold">{row}</span>
            <span className={`w-16 text-center text-lg md:w-24 ${cal ? '' : 'text-ink/25'}`}>{cal ? '✓' : '✕'}</span>
            <span className="grid w-16 place-items-center md:w-24">
              <span className="grid size-7 place-items-center rounded-full bg-indigo text-sm text-white transition-transform duration-300 group-hover:scale-125 group-hover:-rotate-12">✓</span>
            </span>
          </div>
        ))}
        <label htmlFor="all-compare" className="block cursor-pointer py-4 text-center text-sm font-black text-indigo peer-checked:hidden peer-focus-visible:underline md:hidden">
          + {COMPARE.length - SHORT_COMPARE - 1} more things Bunty does
        </label>
      </div>
    </section>
  );
}

const HELPER = [
  { e: '🧮', t: 'Maths by code, not vibes', s: 'Every %, safe bunk and “out of reach” is calculated exactly from your marks. The AI never guesses a number.' },
  { e: '🤏', t: 'AI only where it helps', s: 'Timetable photos are read on your phone, free. AI steps in only for a messy photo or a chat beyond Bunty’s phrases.' },
  { e: '🔒', t: DOWNLOAD ? 'Your data stays on your laptop' : 'Your data stays on your phone', s: DOWNLOAD ? `No sign-up, no account. Lock the app with a PIN or password; your timetable and marks stay on this laptop.${TELEGRAM ? ' Connect Telegram and only the next 7 days’ plan goes to Bunty’s bot.' : ''}` : 'Sign up with your email (a code + your password) to keep your own plan. Your timetable and marks still live on your phone, not on our servers.' },
  { e: '📴', t: 'Works on any phone, even offline', s: 'Install it and it opens with no internet. Hostel Wi-Fi gone? Bunks still work.' },
  { e: '🗣️', t: 'Talks like your friend', s: 'Hinglish or English, typed or spoken. “Aaj sir nahi aaye” is enough.' },
  { e: '🪙', t: 'Free to use', s: 'Typing, files and every number are free. So is reading your timetable photo, right on your phone.' },
];

function JustAHelper() {
  return (
    <section id="helper" className="relative overflow-hidden bg-ink px-5 py-24 text-white md:pr-12 md:pl-28">
      <span aria-hidden className="pointer-events-none absolute -top-24 -left-24 size-96 rounded-full bg-indigo/40 blur-3xl animate-[breathe_7s_ease-in-out_infinite]" />
      <div data-reveal className="reveal relative">
        <p className="text-[11px] font-medium tracking-[.35em] text-white/50 [font-stretch:125%]">05 /</p>
        <h2 className="mt-4 text-[clamp(34px,4.4vw,64px)] leading-[.9] font-black tracking-[-.025em] uppercase [font-stretch:125%]">
          Just a helper.
          <br />
          <span className="text-[#b5a8ff]">Seriously.</span>
        </h2>
        <p className="mt-5 max-w-[52ch] text-[15px] leading-[1.45] text-white/70">
          No “AI revolution”, no 40-step onboarding, no big promises. Just the stuff every hosteler figures out the hard way (bunks, exams, trips home, money), done for
          you, so college feels a little easier.
        </p>
      </div>
      <div className="relative mt-8 grid gap-3 sm:mt-12 sm:grid-cols-2 lg:grid-cols-3 max-sm:-mx-5 max-sm:flex max-sm:snap-x max-sm:snap-mandatory max-sm:overflow-x-auto max-sm:px-5 max-sm:pb-4 max-sm:[scrollbar-width:none]">
        {HELPER.map((h, i) => (
          <div
            key={h.t}
            data-reveal
            style={{ '--d': `${i * 70}ms` } as React.CSSProperties}
            className="reveal group max-sm:w-[82vw] max-sm:shrink-0 max-sm:snap-center"
          >
            <div className="h-full rounded-[24px] bg-white/[.06] p-5 ring-1 ring-white/10 transition-[transform,background-color,box-shadow] duration-500 ease-[cubic-bezier(.16,1,.3,1)] group-hover:-translate-y-1 group-hover:bg-white/[.1] group-hover:ring-indigo">
              <span className="inline-block text-3xl transition-transform duration-500 group-hover:scale-125 group-hover:-rotate-12">{h.e}</span>
              <p className="mt-3 text-lg leading-tight font-black">{h.t}</p>
              <p className="mt-1.5 text-sm leading-snug text-white/60">{h.s}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

