/** The website footer (ADR 0035), shared by the homepage and the guide pages. */
import Link from 'next/link';
import { SHERU, isOpenable, type Feature } from '@kyakaru/core';

export function SiteFooter({ features }: { features: readonly Feature[] }) {
  return (
    <footer className="relative overflow-hidden px-5 pt-20 pb-28 md:pr-12 md:pl-28 md:pb-10">
      <div className="grid gap-10 md:grid-cols-[1.4fr_auto_auto_auto] md:gap-14">
        <div>
          <p className="text-[clamp(22px,2vw,28px)] leading-none font-black uppercase [font-stretch:125%]">
            We bunk, we plan,
            <br />
            we pass. We go home.
          </p>
          <p className="mt-4 text-[13px] text-mute">Made with chai ☕ for every hosteler who&apos;s ever asked “ab kya karu?”</p>
        </div>
        <FooterCol title="The squad" links={[{ label: `${SHERU.emoji} ${SHERU.name}`, href: '/guides/sheru' }, ...features.map((f) => ({ label: `${f.guide.emoji} ${f.guide.name}`, href: `/guides/${f.guide.id}` }))]} />
        <FooterCol title="The app" links={[{ label: 'Open KYA KARU', href: '/home' }, ...features.filter(isOpenable).map((f) => ({ label: f.name, href: f.route })), { label: 'Ask Sheru', href: '/ask' }]} />
        <FooterCol title="The site" links={[{ label: 'The idea', href: '/#story' }, { label: 'Not a calendar', href: '/#why' }, { label: 'Just a helper', href: '/#helper' }, { label: 'Roadmap', href: '/#roadmap' }]} />
      </div>
      <p aria-hidden className="group mt-16 flex text-[clamp(64px,17vw,300px)] leading-[.8] font-black tracking-[-.04em] uppercase select-none [font-stretch:125%]">
        {'KYA KARU?'.split('').map((c, i) => (
          <span key={i} className="text-transparent transition-colors duration-300 [-webkit-text-stroke:1.5px_var(--color-ink)] hover:text-indigo hover:[-webkit-text-stroke-color:var(--color-indigo)]">
            {c === ' ' ? '\u00a0' : c}
          </span>
        ))}
      </p>
      <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-line pt-6 text-[10px] font-semibold tracking-[.32em] text-mute uppercase [font-stretch:125%]">
        <span>© 2026 · KYA KARU</span>
        <span>
          Phase 1 · <span className="text-ink">attendance live</span>
        </span>
        <span className="flex-1" />
        <span className="flex gap-1" aria-hidden>
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} style={{ animationDelay: `${i * 0.12}s` }} className="size-1 rounded-full bg-ink animate-[blink_1.8s_ease-in-out_infinite]" />
          ))}
        </span>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: { label: string; href: string }[] }) {
  return (
    <div>
      <p className="text-[10px] font-bold tracking-[.3em] text-mute uppercase">{title}</p>
      <ul className="mt-3 space-y-1.5">
        {links.map((l) => (
          <li key={l.label}>
            <Link href={l.href} className="group inline-flex items-center gap-1 text-[14px] text-[#4f4b45] transition-colors hover:text-ink">
              {l.label}
              <span className="text-[11px] transition-all duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-indigo">↗</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
