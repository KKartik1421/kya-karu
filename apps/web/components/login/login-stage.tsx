'use client';

/**
 * The login page (founder's design, docs/design/05-login-page.md; ADR 0053).
 *
 *   black → Sheru rises and pulls the curtain down (clip A) → it melts into the stage loop
 *   (clip B, loops with no seam) → the small frosted form rises in → email, then the two checks
 *   (password + a code sent to the email; ADR 0055, components/login/auth-steps.tsx) → the last
 *   button turns into a loading bar with Sheru's paw running along it → green ✓ (a new account
 *   gets confetti and "Account ban gaya!") → Sheru lifts the curtain (clip C) → about a second
 *   of warm light → the welcome questions (new) or Home.
 *
 * Kind to slow phones: clip A plays fully only the first time on a device (then straight to the
 * stage), always with Skip. Data Saver / 2G gets a still with a curtain wipe; reduced motion
 * gets the still and no movement. Phones get the portrait clips, laptops the landscape ones.
 */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { clearSwitch, signIn, signOut, switchAsked, useAccount } from '@/lib/account';
import { AFTER_UNLOCK } from '@/components/app-lock';
import { DOWNLOAD } from '@/lib/edition';
import { AuthSteps, type Verified } from './auth-steps';
import { LockSteps } from './lock-steps';
import { Confetti } from './intro-flow';
import { readData, useAppData, useHydrated } from '@/lib/store';

type Shape = 'p' | 'l';
type Mode = 'full' | 'quick' | 'lite' | 'still';
type Phase = 'black' | 'curtain' | 'stage' | 'loading' | 'done' | 'opening' | 'leaving';

const SEEN = 'kyakaru:curtain-seen';
/**
 * Clip A is cut where Sheru's pose matches clip B's first frame (paw on the rope), plus this much
 * overlap: B fades in over it, under a soft warm bloom like stage lights coming up, which also
 * hides the curtain changing style on phones.
 */
/**
 * Pace (founder: "cut it by a second or two, smooth but not slow"). The clips play a little
 * faster than Gemini made them and skip their darkest start; the blend is timed in real time.
 */
const CURTAIN_RATE = 1.2;
const CURTAIN_SKIP_S = 0.5; // clip A opens on near-black: start half a second in
const CURTAIN_MATCH_S = 1; // clip A's last second overlaps clip B's first pose
const OPEN_RATE = 1.25;
/**
 * Clip C: the light bursts in at 3.25 s (laptop clip) / 4.9 s (phone clip). The founder wants it on
 * screen for about a second: leave this far into the clip, then a short fade into the app.
 */
const OPEN_LEAVE_S: Record<Shape, number> = { l: 4.0, p: 5.6 };
const LEAVE_FADE_MS = 450;
const BLEND_MS = Math.round((CURTAIN_MATCH_S / CURTAIN_RATE) * 1000);
const LOGIN_MS = 1250; // the paw bar's run

const src = (name: string, shape: Shape, ext = 'mp4') => `/login/${name}-${shape}.${ext}`;

function pickShape(): Shape {
  return window.innerWidth / window.innerHeight < 0.9 ? 'p' : 'l';
}

function pickMode(): Mode {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'still';
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (c?.saveData || /(^|-)2g$/.test(c?.effectiveType ?? '')) return 'lite';
  try {
    return localStorage.getItem(SEEN) ? 'quick' : 'full';
  } catch {
    return 'full';
  }
}

export function LoginStage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const account = useAccount();
  const data = useAppData();

  const [shape, setShape] = useState<Shape>('l');
  const [mode, setMode] = useState<Mode | null>(null);
  const [phase, setPhase] = useState<Phase>('black');
  const [error, setErrorState] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [creating, setCreating] = useState(false);
  const [welcome, setWelcome] = useState<{ moved: boolean; isNew: boolean } | null>(null);
  const [bloom, setBloom] = useState(false);
  /** "Switch account" on Me: the tapped account's email. The current one stays open until this one passes both checks. */
  const [switching] = useState(switchAsked);
  useEffect(() => clearSwitch, []);

  const curtainRef = useRef<HTMLVideoElement>(null);
  const shakeRef = useRef<HTMLDivElement>(null);
  // A wrong answer shakes the card without resetting the step the student is on.
  useEffect(() => {
    if (!shakeKey || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    shakeRef.current?.animate(
      [{ transform: 'translateX(0)' }, { transform: 'translateX(-10px)' }, { transform: 'translateX(9px)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(0)' }],
      { duration: 450, easing: 'ease' },
    );
  }, [shakeKey]);
  const stageRef = useRef<HTMLVideoElement>(null);
  const openRef = useRef<HTMLVideoElement>(null);
  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  // Decide shape and mode once we're in the browser; keep the shape in step with rotation.
  useEffect(() => {
    setShape(pickShape());
    setMode(pickMode());
    // The black cover the website's Login button laid down: our own black is up now.
    document.getElementById('kk-black')?.remove();
    const onResize = () => setShape(pickShape());
    window.addEventListener('resize', onResize);
    const t = timers.current;
    return () => {
      window.removeEventListener('resize', onResize);
      t.forEach(clearTimeout);
    };
  }, []);

  // Start: full mode plays the curtain pull; the rest go straight to the stage.
  useEffect(() => {
    if (!mode) return;
    if (mode === 'full') {
      later(() => setPhase('curtain'), 250);
    } else {
      later(() => setPhase('stage'), mode === 'quick' ? 250 : 120);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // Clip A: play it; a little before its end, the stage loop fades in on top.
  useEffect(() => {
    if (phase !== 'curtain') return;
    const a = curtainRef.current;
    if (!a) return;
    a.currentTime = CURTAIN_SKIP_S;
    a.playbackRate = CURTAIN_RATE;
    a.play().catch(() => setPhase('stage'));
    const blend = () => {
      setBloom(true);
      later(() => setBloom(false), BLEND_MS + 400);
      setPhase('stage');
    };
    const onTime = () => {
      if (a.duration && a.currentTime >= a.duration - CURTAIN_MATCH_S) blend();
    };
    const onEnd = () => setPhase('stage');
    a.addEventListener('timeupdate', onTime);
    a.addEventListener('ended', onEnd);
    a.addEventListener('error', onEnd);
    return () => {
      a.removeEventListener('timeupdate', onTime);
      a.removeEventListener('ended', onEnd);
      a.removeEventListener('error', onEnd);
    };
  }, [phase]);

  // Clip B: the loop runs from the moment the stage shows until the curtain lifts.
  const onStage = phase === 'stage' || phase === 'loading' || phase === 'done';
  useEffect(() => {
    const b = stageRef.current;
    if (!b || !(mode === 'full' || mode === 'quick')) return;
    if (onStage) {
      b.play().catch(() => {});
      try {
        localStorage.setItem(SEEN, '1');
      } catch {}
    }
  }, [onStage, mode, shape]);

  // Clip C: after login, Sheru lifts the curtain; then warm light and the next page.
  const where = () => (readData().profile?.introDone ? ((DOWNLOAD && sessionStorage.getItem(AFTER_UNLOCK)) || '/home') : '/welcome');
  useEffect(() => {
    if (phase !== 'opening') return;
    const c = openRef.current;
    const leave = () => {
      setPhase('leaving');
      later(() => router.replace(where()), LEAVE_FADE_MS + 50);
    };
    if (!c || mode === 'lite' || mode === 'still') {
      later(leave, mode === 'still' ? 150 : 500);
      return;
    }
    c.currentTime = 0;
    c.playbackRate = OPEN_RATE;
    c.play().catch(leave);
    const onTime = () => {
      if (c.currentTime >= Math.min(OPEN_LEAVE_S[shape], (c.duration || 99) - 0.5)) leave();
    };
    c.addEventListener('timeupdate', onTime);
    c.addEventListener('ended', leave);
    c.addEventListener('error', leave);
    return () => {
      c.removeEventListener('timeupdate', onTime);
      c.removeEventListener('ended', leave);
      c.removeEventListener('error', leave);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // The next page is warm and bright: have it ready.
  useEffect(() => {
    router.prefetch('/welcome');
    router.prefetch('/home');
  }, [router]);

  const setError = (msg: string | null) => {
    setErrorState(msg);
    if (msg) setShakeKey((k) => k + 1);
  };

  /** Both checks passed: the paw bar runs, then the account opens. */
  const onVerified = (v: Verified) => enter(v.isNew, () => signIn(v.email, v.password ? { password: v.password } : {}));

  const enter = (making: boolean, act: () => { movedGuestData: boolean; isNew: boolean }) => {
    if (phase !== 'stage') return;
    setError(null);
    setCreating(making);
    setPhase('loading');
    const c = openRef.current;
    if (c && c.preload !== 'auto') {
      c.preload = 'auto';
      c.load();
    }
    later(() => {
      try {
        const r = act();
        setWelcome({ moved: r.movedGuestData, isNew: r.isNew });
        setPhase('done');
        // A new account gets a moment for its confetti.
        later(() => setPhase('opening'), r.isNew ? 1300 : 650);
      } catch {
        setError('Kuch gadbad hui. Ek baar aur try kar.');
        setPhase('stage');
      }
    }, LOGIN_MS);
  };

  const skip = () => {
    if (phase === 'curtain') setPhase('stage');
    if (phase === 'opening') {
      setPhase('leaving');
      later(() => router.replace(where()), 500);
    }
  };

  const moving = mode === 'full' || mode === 'quick';
  // The form stays through the curtain lift so it can fade out instead of vanishing.
  const showForm = hydrated && (onStage || phase === 'opening' || phase === 'leaving');
  const formGone = phase === 'opening' || phase === 'leaving';
  const signedInAlready = !DOWNLOAD && hydrated && account && phase === 'stage' && !welcome && !switching;
  const name = data.profile?.name;

  return (
    <main className="fixed inset-0 overflow-hidden bg-black text-ink select-none">
      {/* Clip A: the curtain pull (first time only) */}
      {mode === 'full' && (
        <video
          ref={curtainRef}
          key={`a-${shape}`}
          src={src('curtain', shape)}
          muted
          playsInline
          preload="auto"
          aria-hidden
          className={`absolute inset-0 size-full object-cover transition-opacity duration-500 ${phase === 'curtain' ? 'opacity-100' : 'opacity-0'}`}
        />
      )}

      {/* Clip B: the stage loop, faded in over the end of clip A */}
      {moving && (
        <video
          ref={stageRef}
          key={`b-${shape}`}
          src={src('stage', shape)}
          poster={src('stage', shape, 'webp')}
          muted
          loop
          playsInline
          preload="auto"
          aria-hidden
          style={{ transitionDuration: `${mode === 'full' ? BLEND_MS : 600}ms` }}
          className={`absolute inset-0 size-full object-cover transition-opacity ease-out ${onStage ? 'opacity-100' : 'opacity-0'}`}
        />
      )}

      {/* Data Saver / reduced motion: one still */}
      {(mode === 'lite' || mode === 'still') && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src('still', shape, 'webp')}
          alt=""
          aria-hidden
          className="absolute inset-0 size-full object-cover"
          style={mode === 'lite' ? { animation: 'curtainWipe 1.1s cubic-bezier(.65,0,.35,1) both' } : undefined}
        />
      )}

      {/* Clip C: the curtain lifts after login */}
      {moving && (
        <video
          ref={openRef}
          key={`c-${shape}`}
          src={src('open', shape)}
          muted
          playsInline
          preload="none"
          aria-hidden
          className={`absolute inset-0 size-full object-cover transition-opacity duration-500 ${phase === 'opening' || phase === 'leaving' ? 'opacity-100' : 'opacity-0'}`}
        />
      )}

      {/* Stage lights coming up while clip A melts into clip B */}
      {bloom && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 mix-blend-screen"
          style={{
            background: 'radial-gradient(70% 60% at 50% 38%, #fff3dc 0%, rgb(255 236 200 / 0.6) 45%, transparent 75%)',
            animation: `stageBloom ${BLEND_MS + 400}ms ease-in-out both`,
            ['--peak' as string]: shape === 'p' ? '0.75' : '0.35',
          }}
        />
      )}

      {/* Soft vignette so the form and edges sit in the light */}
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_45%,transparent_55%,rgb(0_0_0/0.35)_100%)]" />

      {/* Top bar: back to the website */}
      <div className={`absolute inset-x-0 top-0 flex items-center justify-between px-5 pt-[max(env(safe-area-inset-top),1rem)] transition-opacity duration-700 ${onStage ? 'opacity-100' : 'opacity-0'}`}>
        <Link href="/" className="rounded-full bg-white/55 px-4 py-2 text-xs font-black tracking-tight backdrop-blur-md transition-transform hover:scale-105 [font-stretch:125%]">
          ← KYA KARU<span className="text-indigo">?</span>
        </Link>
      </div>

      {/* Skip: always there while a clip plays */}
      {(phase === 'curtain' || phase === 'opening') && (
        <button
          type="button"
          onClick={skip}
          className="absolute right-5 bottom-[max(env(safe-area-inset-bottom),1.25rem)] z-20 rounded-full bg-white/20 px-4 py-2 text-xs font-bold tracking-[.2em] text-white uppercase backdrop-blur-md transition hover:bg-white/35"
          style={{ animation: 'fadeIn .6s 1s both' }}
        >
          Skip ›
        </button>
      )}

      {/* The form: small and frosted, so Sheru stays the star */}
      {showForm && (
        <div
          className={
            shape === 'p'
              ? 'absolute inset-x-4 bottom-[max(env(safe-area-inset-bottom),1rem)] mx-auto max-w-sm'
              : 'absolute top-1/2 left-[6vw] w-[min(380px,40vw)] -translate-y-1/2'
          }
        >
          <div
            ref={shakeRef}
            className="transition-[opacity,transform,filter] duration-500 ease-in"
            style={formGone ? { opacity: 0, transform: 'translateY(-14px) scale(.97)', filter: 'blur(4px)' } : undefined}
          >
            <div
              className={`relative rounded-[28px] border border-white/60 bg-white/55 shadow-[0_20px_60px_rgb(11_11_11/0.25)] backdrop-blur-xl ${shape === 'p' ? 'p-4' : 'p-6'}`}
              style={{ animation: `loginCardIn .8s var(--ease-out-expo) ${mode === 'full' ? '.35s' : '.15s'} both` }}
            >
              <Reaction error={error} loading={phase === 'loading'} creating={creating} />
              {welcome?.isNew && (phase === 'done' || phase === 'opening') && <Confetti />}
              {DOWNLOAD ? (
                <LockSteps
                  name={name}
                  locked={phase !== 'stage'}
                  onError={setError}
                  onDone={(how) => enter(how === 'made', () => ({ movedGuestData: false, isNew: how === 'made' }))}
                  submitButton={(label, busy) => <LoginButton phase={phase} label={label} busy={busy} isNew={!!welcome?.isNew} />}
                />
              ) : signedInAlready ? (
                <SignedIn name={name} email={account.email} onOpen={() => router.replace(where())} onOut={() => signOut()} />
              ) : (
                <AuthSteps
                  startEmail={switching ?? ''}
                  compact={shape === 'p'}
                  locked={phase !== 'stage'}
                  onError={setError}
                  onVerified={onVerified}
                  submitButton={(label, busy) => <LoginButton phase={phase} label={label} busy={busy} isNew={!!welcome?.isNew} />}
                />
              )}
              {switching && account && phase === 'stage' && !welcome && (
                <button type="button" onClick={() => router.replace('/me')} className="mt-1 w-full truncate rounded-full py-1.5 text-[11px] font-bold text-ink/55 transition hover:bg-white/60 hover:text-ink">
                  Rehne de, {account.email} mein hi reh
                </button>
              )}
              {welcome?.moved && phase !== 'stage' && (
                <p className="mt-2 text-center text-[11px] font-bold text-ink/60" style={{ animation: 'fadeIn .4s both' }}>
                  Jo tune pehle set kiya tha, sab is account mein aa gaya ✓
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Warm light, then the next page */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-30 bg-bone"
        style={{ opacity: phase === 'leaving' ? 1 : 0, transition: `opacity ${LEAVE_FADE_MS}ms ease-in` }}
      />
    </main>
  );
}

function LoginButton({ phase, label, busy, isNew }: { phase: Phase; label: string; busy: boolean; isNew: boolean }) {
  // (h-12 everywhere: a thumb-sized target on phones too)
  const loading = phase === 'loading';
  const done = phase === 'done' || phase === 'opening' || phase === 'leaving';
  return (
    <button
      type="submit"
      disabled={phase !== 'stage' || busy}
      aria-live="polite"
      className={`relative mt-3 flex h-12 w-full items-center justify-center overflow-hidden rounded-full text-sm font-black tracking-[.18em] text-white uppercase transition-[background-color,transform,box-shadow] duration-500 [font-stretch:115%] ${
        done ? 'bg-skip shadow-[0_10px_30px_rgb(48_164_108/0.45)]' : 'bg-indigo shadow-[0_10px_30px_rgb(91_61_245/0.4)] hover:-translate-y-0.5 active:scale-[.98]'
      }`}
    >
      {!loading && !done && (
        <>
          {busy ? (
            <span className="flex gap-1" aria-label="Wait">
              {[0, 1, 2].map((i) => (
                <span key={i} className="size-1.5 rounded-full bg-white" style={{ animation: `pawHop .5s ${i * 0.12}s ease-in-out infinite` }} />
              ))}
            </span>
          ) : (
            <>
              <span>{label}</span>
              <span className="ml-2 transition-transform group-hover:translate-x-1">→</span>
            </>
          )}
          {/* idle shine */}
          <span aria-hidden className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/4 bg-white/35 blur-[2px]" style={{ animation: 'shine 3.4s ease-in-out infinite' }} />
        </>
      )}
      {loading && (
        <>
          <span className="sr-only">Logging in</span>
          <span aria-hidden className="absolute inset-1.5 rounded-full bg-white/20" />
          <span aria-hidden className="absolute inset-1.5 origin-left rounded-full bg-white/85" style={{ animation: `loginFill ${LOGIN_MS - 50}ms cubic-bezier(.45,.05,.3,1) both` }} />
          <span aria-hidden className="absolute inset-y-0 right-6 left-6">
            <span className="absolute top-1/2" style={{ animation: `loginPaw ${LOGIN_MS - 50}ms cubic-bezier(.45,.05,.3,1) both` }}>
              <span className="block text-xl" style={{ animation: 'pawHop .32s ease-in-out infinite' }}>
                🐾
              </span>
            </span>
          </span>
        </>
      )}
      {done && (
        <span className="flex items-center gap-2" style={{ animation: 'pop .45s var(--ease-out-expo) both' }}>
          <span className="grid size-6 place-items-center rounded-full bg-white text-skip">✓</span> {isNew ? (DOWNLOAD ? 'Lock lag gaya! 🔒' : 'Account ban gaya! 🎉') : 'Andar aa ja!'}
        </span>
      )}
    </button>
  );
}

/** Sheru's little reaction next to the form: a facepalm for a wrong email, a watch-tap while waiting. */
function Reaction({ error, loading, creating }: { error: string | null; loading: boolean; creating: boolean }) {
  const show = error
    ? { img: '/login/react-facepalm.webp', text: error }
    : loading
      ? { img: '/login/react-watch.webp', text: creating ? (DOWNLOAD ? 'Ruk, lock laga raha hoon ⌚' : 'Ruk, tera account bana raha hoon ⌚') : 'Ruk, tera plan khol raha hoon ⌚' }
      : null;
  if (!show) return null;
  return (
    <div key={show.img + show.text} role="status" className="absolute -top-14 right-3 flex items-center gap-2" style={{ animation: 'reactIn .5s var(--ease-out-expo) both' }}>
      <span className="max-w-[190px] rounded-2xl rounded-br-sm bg-ink px-3 py-2 text-[11px] leading-snug font-bold text-white shadow-lg">{show.text}</span>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={show.img} alt="" className="size-14 rounded-full border-2 border-white object-cover shadow-lg" />
    </div>
  );
}

function SignedIn({ name, email, onOpen, onOut }: { name?: string; email: string; onOpen: () => void; onOut: () => void }) {
  return (
    <div>
      <p className="text-[10px] font-bold tracking-[.3em] text-ink/60 uppercase">🦁 Sheru · Already andar</p>
      <h1 className="mt-1.5 text-[30px] leading-[.95] font-black tracking-[-.02em] uppercase [font-stretch:125%]">
        Wapas aa gaya{name ? `, ${name}` : ''}!
      </h1>
      <p className="mt-2 truncate text-sm text-ink/70">{email}</p>
      <button type="button" onClick={onOpen} className="mt-4 h-12 w-full rounded-full bg-indigo text-sm font-black tracking-[.18em] text-white uppercase shadow-[0_10px_30px_rgb(91_61_245/0.4)] transition-transform hover:-translate-y-0.5 [font-stretch:115%]">
        App khol →
      </button>
      <button type="button" onClick={onOut} className="mt-2 h-10 w-full rounded-full text-xs font-bold tracking-[.15em] text-ink/60 uppercase transition hover:bg-white/60 hover:text-ink">
        Doosre account se login
      </button>
    </div>
  );
}
