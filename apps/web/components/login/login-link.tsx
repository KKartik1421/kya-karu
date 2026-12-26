'use client';

/**
 * Every Login button (website rail, menus, app): the screen fades to black first, then the
 * login page takes over in the same black, so Sheru rises out of the dark (05-login-page.md).
 * Hovering starts fetching the first clip so it is ready by the click.
 */
import { useRouter } from 'next/navigation';
import { useRef } from 'react';
import { askSwitch } from '@/lib/account';

/** `switchTo`: another account on this device; the login page opens with its email filled in. */
export function LoginLink({ className, style, children, label = 'Login', switchTo }: { className?: string; style?: React.CSSProperties; children: React.ReactNode; label?: string; switchTo?: string }) {
  const router = useRouter();
  const warmed = useRef(false);

  const warm = () => {
    if (warmed.current) return;
    warmed.current = true;
    router.prefetch('/login');
    const shape = window.innerWidth / window.innerHeight < 0.9 ? 'p' : 'l';
    for (const href of [`/login/curtain-${shape}.mp4`, `/login/stage-${shape}.webp`]) {
      const l = document.createElement('link');
      l.rel = 'prefetch';
      l.href = href;
      document.head.appendChild(l);
    }
  };

  const go = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    if (switchTo) askSwitch(switchTo);
    warm();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      router.push('/login');
      return;
    }
    const black = document.createElement('div');
    black.id = 'kk-black';
    black.setAttribute('aria-hidden', 'true');
    black.style.cssText = 'position:fixed;inset:0;z-index:2147483646;background:#000;opacity:0;transition:opacity .45s ease-in;pointer-events:none';
    document.body.appendChild(black);
    requestAnimationFrame(() => (black.style.opacity = '1'));
    window.setTimeout(() => router.push('/login'), 470);
    // Safety: never leave the black cover up if the page didn't change.
    window.setTimeout(() => black.remove(), 6000);
  };

  return (
    <a href="/login" onClick={go} onPointerEnter={warm} onFocus={warm} aria-label={label} className={className} style={style}>
      {children}
    </a>
  );
}
