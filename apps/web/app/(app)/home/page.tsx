import Link from 'next/link';
import { FEATURES, SHERU, isOpenable, visibleFeatures } from '@kyakaru/core';
import { ByLang } from '@/components/by-lang';
import { HelloName } from '@/components/hello-name';

export default function HomePage() {
  const features = visibleFeatures();
  const firstUp = features.find(isOpenable) ?? FEATURES[0];

  return (
    <main className="stagger space-y-7">
      <header style={{ '--i': 0 } as React.CSSProperties} className="flex items-center justify-between">
        <span className="text-lg font-black tracking-tight [font-stretch:125%]">
          KYA KARU<span className="text-indigo">?</span>
        </span>
        <span className="rounded-full bg-white/50 px-3 py-1.5 text-[10px] font-bold tracking-[.25em] text-mute uppercase backdrop-blur">
          Phase 1 · Beta
        </span>
      </header>

      <section style={{ '--i': 1 } as React.CSSProperties}>
        <HelloName />
        <h1 className="text-[clamp(48px,18.5vw,96px)] leading-[.84] font-black tracking-[-.03em] uppercase [font-stretch:125%]">
          Kya
          <br />
          Karu<span className="text-indigo">?</span>
        </h1>
        <p className="mt-5 font-dev text-[28px] leading-tight font-extrabold">
          College में हूँ,
          <br />
          अब <span className="text-indigo">क्या करूँ?</span>
        </p>
      </section>

      <Link
        href="/ask"
        style={{ '--i': 2 } as React.CSSProperties}
        className="group relative flex items-center gap-4 overflow-hidden rounded-[28px] bg-indigo p-5 text-white transition-transform duration-500 active:scale-[.98]"
      >
        <span className="grid size-16 shrink-0 place-items-center rounded-full bg-white/15 text-4xl animate-bob">{SHERU.emoji}</span>
        <span>
          <span className="block text-[10px] font-bold tracking-[.3em] text-white/70 uppercase">Don&apos;t know what to do?</span>
          <span className="mt-1 block text-2xl font-black uppercase [font-stretch:125%]">Ask Sheru</span>
        </span>
        <span className="ml-auto grid size-10 place-items-center rounded-full bg-white text-ink transition-transform duration-500 group-hover:rotate-45">↗</span>
        <span aria-hidden className="pointer-events-none absolute -top-10 -right-6 text-[140px] font-black text-white/10">?</span>
      </Link>

      <Link
        href={firstUp.route}
        style={{ '--i': 3 } as React.CSSProperties}
        className="group block rounded-[28px] bg-bone-2 p-5 shadow-[0_1px_0_var(--color-line)] transition-all duration-500 hover:-translate-y-1 hover:shadow-[0_18px_40px_rgb(11_11_11/0.08)]"
      >
        <span className="text-[10px] font-bold tracking-[.3em] text-indigo uppercase">First up · with {firstUp.guide.name}</span>
        <span className="mt-2 flex items-end justify-between gap-3">
          <span className="text-[34px] leading-[.9] font-black uppercase [font-stretch:125%]">
            <ByLang en={<>Class today:<br />go or skip?</>} hinglish={<>Aaj class<br />jaun ya nahi?</>} />
          </span>
          <span className="text-5xl transition-transform duration-500 group-hover:-rotate-12 group-hover:scale-110">{firstUp.guide.emoji}</span>
        </span>
        <span className="mt-3 block text-sm text-mute">{firstUp.tagline}</span>
      </Link>

      <section style={{ '--i': 4 } as React.CSSProperties}>
        <div className="flex items-baseline justify-between">
          <h2 className="text-[10px] font-bold tracking-[.3em] text-mute uppercase">The squad</h2>
          <Link href="/squad" className="-my-2 py-2 text-xs font-bold text-indigo">
            See all →
          </Link>
        </div>
        <ul className="mt-3 flex gap-2.5 overflow-x-auto pb-2 [scrollbar-width:none]">
          {features.map((f) => (
            <li key={f.id}>
              <Link
                href={isOpenable(f) ? f.route : '/squad'}
                className="flex w-20 flex-col items-center gap-1.5 rounded-2xl bg-white/45 py-3 text-center transition-transform duration-300 hover:-translate-y-1 active:scale-95"
              >
                <span className="text-3xl">{f.guide.emoji}</span>
                <span className="text-[11px] font-bold">{f.guide.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
