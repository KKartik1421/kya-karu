'use client';

/**
 * The login form (ADR 0055): two clear buttons on top, **Login** and **Sign up**, and two checks
 * either way: a password and a 6-digit code sent to the email.
 *
 *   Login:    email + password → code → in.
 *   Sign up:  email → code (proves the email is theirs) → create a password → in (confetti).
 *   Forgot password (on Login): code → new password → in.
 *   An older account with no password yet: Login sends the code, then asks for a new password.
 *
 * Accounts live on this device until the cloud sign-in (ADR 0053), so "Login" knows only the
 * accounts made here; a wrong tab gets a one-tap switch. Codes come from /api/auth/otp. The password
 * is hashed on this device (lib/password.ts) and never leaves it. The last step hands over to the
 * stage, which runs the paw bar and the curtain lift.
 */
import { useEffect, useRef, useState } from 'react';
import { useHumanCheck } from './human-check';
import { accountFor, deviceAccounts, isValidEmail, normaliseEmail } from '@/lib/account';
import { suggestEmail } from '@/lib/auth/email-typo';
import { checkPassword, hashPassword, MIN_PASSWORD, passwordStrength, type PasswordHash } from '@/lib/password';

type Mode = 'login' | 'signup';
type Step = 'start' | 'code' | 'create';
type Purpose = 'new' | 'login' | 'reset' | 'upgrade';

export interface Verified {
  readonly email: string;
  readonly isNew: boolean;
  readonly password?: PasswordHash;
}

const RESEND_S = 30;

/** "20 second", "12 minute", "5 ghante". */
const waitText = (s: number) => (s < 90 ? `${s} second` : s < 5400 ? `${Math.ceil(s / 60)} minute` : `${Math.ceil(s / 3600)} ghante`);

export function AuthSteps({
  startEmail = '',
  compact,
  locked,
  onError,
  onVerified,
  submitButton,
}: {
  /** Switching to an account on this device: its email, already filled in. */
  startEmail?: string;
  compact: boolean;
  /** The stage is busy (paw bar, curtain): no input. */
  locked: boolean;
  onError: (message: string | null) => void;
  onVerified: (v: Verified) => void;
  submitButton: (label: string, busy: boolean) => React.ReactNode;
}) {
  // First visit on this device: Sign up. Someone has an account here already: Login.
  const [mode, setMode] = useState<Mode>(() => (typeof window !== 'undefined' && deviceAccounts().length ? 'login' : 'signup'));
  const [step, setStep] = useState<Step>('start');
  const [purpose, setPurpose] = useState<Purpose>('new');
  const [email, setEmail] = useState(startEmail);
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [show, setShow] = useState(false);
  const [code, setCode] = useState('');
  const [token, setToken] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [wrongPw, setWrongPw] = useState(0);
  /** After a wrong-tab error: offer the other tab in one tap. */
  const [suggest, setSuggest] = useState<Mode | null>(null);
  /** "Did you mean …?" for a typo in the email's domain. */
  const [fix, setFix] = useState<string | null>(null);
  /** The email we already asked "did you mean …?" about; sending it again means "yes, this one". */
  const [askedFix, setAskedFix] = useState<string | null>(null);

  /** A likely typo (gmial.com): ask once, before any code is sent. */
  const typoFirst = (): boolean => {
    const clean = normaliseEmail(email);
    const s = suggestEmail(clean);
    if (!s || askedFix === clean) return false;
    setFix(s);
    setAskedFix(clean);
    onError(`Kya ye ${s} tha? 🤔 Tap karke theek kar, ya “${mode === 'login' ? 'Aage' : 'Code bhej'}” dobara daba agar yahi sahi hai.`);
    return true;
  };
  const codeRef = useRef<HTMLInputElement>(null);
  const human = useHumanCheck();

  useEffect(() => {
    if (step !== 'code') return;
    const t = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(t);
  }, [step]);

  const fail = (msg: string, offer: Mode | null = null) => {
    onError(msg);
    setSuggest(offer);
    setBusy(false);
  };

  const switchMode = (m: Mode) => {
    if (locked || busy) return;
    setMode(m);
    setStep('start');
    setSuggest(null);
    setPassword('');
    setPassword2('');
    onError(null);
  };

  async function sendCode(p: Purpose): Promise<boolean> {
    setBusy(true);
    onError(null);
    setSuggest(null);
    try {
      let pass: string | undefined;
      try {
        pass = await human.token();
      } catch {
        fail(navigator.onLine ? 'Robot check pura nahi hua 🤖 Ek baar aur try kar.' : 'Net nahi hai 📵 Login ke liye internet chahiye.');
        return false;
      }
      const res = await fetch('/api/auth/otp', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'send', email: normaliseEmail(email), human: pass }) });
      const json = (await res.json().catch(() => ({}))) as { token?: string; to?: string; devCode?: string; error?: string; waitS?: number; suggestion?: string };
      if (!res.ok || !json.token) {
        if (json.error === 'no-mail') {
          if (json.suggestion) setFix(json.suggestion);
          fail(json.suggestion ? `Ye email mail receive nahi karta 📭 Kya ye tha: ${json.suggestion}?` : 'Ye email mail receive nahi karta 📭 Spelling check kar.');
        } else if (json.error === 'disposable') fail('Temporary email nahi chalega 🙅 Apna asli email daal.');
        else if (json.error === 'bad-email') fail('Ye email toh nahi lagta 🤦');
        else if (json.error === 'wait') fail(`Thoda ruk: ${waitText(json.waitS ?? 30)} mein naya code maang 🙏`);
        else if (json.error === 'daily') fail(`Aaj bahut log aa gaye, login code khatam 😅 ${waitText(json.waitS ?? 3600)} baad try kar.`);
        else if (json.error === 'human') fail('Robot check pass nahi hua 🤖 Ek baar aur try kar.');
        else if (json.error === 'email-failed') fail('Email nahi gaya. Ek minute baad try kar.');
        else if (json.error === 'not-set-up') fail('Login abhi band hai (email set nahi hua). Thodi der mein aa.');
        else fail('Code nahi bhej paaya. Ek baar aur try kar.');
        return false;
      }
      setToken(json.token);
      setSentTo(json.to ?? email);
      setDevCode(json.devCode ?? null);
      setResendAt(Date.now() + RESEND_S * 1000);
      setNow(Date.now());
      setCode('');
      setPurpose(p);
      setStep('code');
      setBusy(false);
      window.setTimeout(() => codeRef.current?.focus(), 350);
      return true;
    } catch {
      fail(navigator.onLine ? 'Server se baat nahi hui. Ek baar aur try kar.' : 'Net nahi hai 📵 Login ke liye internet chahiye.');
      return false;
    }
  }

  const badEmail = () => fail(email.trim() ? 'Ye email toh nahi lagta 🤦' : 'Pehle apna email toh daal 🤦');

  async function onLogin() {
    if (!isValidEmail(email)) return badEmail();
    if (!accountFor(email) && typoFirst()) return;
    const acc = accountFor(email);
    if (!acc) return fail('Is email ka account yahan nahi hai. Pehli baar? Sign up kar 👇', 'signup');
    if (!acc.password) return sendCode('upgrade'); // made before passwords: code, then set one
    if (!password) return fail('Password daal 🤦');
    setBusy(true);
    if (!(await checkPassword(password, acc.password))) {
      setWrongPw((n) => n + 1);
      return fail(wrongPw >= 2 ? 'Phir galat. “Password bhool gaya?” daba 👇' : 'Galat password 🤦 Dhyan se.');
    }
    await sendCode('login');
  }

  async function onSignup() {
    if (!isValidEmail(email)) return badEmail();
    if (typoFirst()) return;
    const acc = accountFor(email);
    if (acc?.password) return fail('Is email ka account pehle se hai. Login kar 👇', 'login');
    await sendCode(acc ? 'upgrade' : 'new');
  }

  async function onCode(value = code) {
    if (!/^\d{6}$/.test(value) || !token) return fail('Poore 6 number daal 🤦');
    setBusy(true);
    onError(null);
    try {
      const res = await fetch('/api/auth/otp', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'verify', email: normaliseEmail(email), code: value, token }) });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!json.ok) {
        setCode('');
        codeRef.current?.focus();
        if (json.error === 'expired') return fail('Code purana ho gaya ⌛ Naya maang.');
        if (json.error === 'too-many') return fail('Bahut galat try. Naya code maang.');
        return fail('Galat code 🤦 Email dobara dekh.');
      }
      setBusy(false);
      if (purpose === 'login') return onVerified({ email, isNew: false });
      setPassword('');
      setPassword2('');
      setStep('create');
    } catch {
      fail(navigator.onLine ? 'Server se baat nahi hui. Ek baar aur try kar.' : 'Net nahi hai 📵');
    }
  }

  async function onCreate() {
    if (password.length < MIN_PASSWORD) return fail(`Kam se kam ${MIN_PASSWORD} letters ka password 🔐`);
    if (password !== password2) return fail('Dono password alag hain 🤦');
    setBusy(true);
    onError(null);
    const hash = await hashPassword(password);
    setBusy(false);
    onVerified({ email, isNew: purpose === 'new', password: hash });
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (locked || busy) return;
    if (step === 'start') void (mode === 'login' ? onLogin() : onSignup());
    else if (step === 'code') void onCode();
    else void onCreate();
  };

  const back = () => {
    onError(null);
    setBusy(false);
    setStep('start');
    setCode('');
    setPassword('');
    setPassword2('');
  };

  const heading =
    step === 'start' ? (
      mode === 'login' ? (
        <>
          Wapas <span className="text-indigo">aaja.</span>
        </>
      ) : (
        <>
          Pehli baar? <span className="text-indigo">Aaja!</span>
        </>
      )
    ) : step === 'code' ? (
      <>
        Code <span className="text-indigo">daal.</span>
      </>
    ) : purpose === 'new' ? (
      <>
        Password <span className="text-indigo">bana.</span>
      </>
    ) : (
      <>
        Naya <span className="text-indigo">password.</span>
      </>
    );
  const sub =
    step === 'start'
      ? mode === 'login'
        ? 'Email aur password daal. Phir ek code tere email pe aayega.'
        : 'Apna email daal. Ek code bhejenge, phir password banayenge.'
      : step === 'code'
        ? `6 number ka code bheja hai: ${sentTo}`
        : purpose === 'new'
          ? 'Last step! Aage se login pe ye password + email code.'
          : 'Ye naya password yaad rakh.';
  const total = mode === 'login' && purpose !== 'reset' && purpose !== 'upgrade' ? 2 : 3;
  const stepNo = step === 'start' ? 1 : step === 'code' ? 2 : 3;
  const waitS = Math.max(0, Math.ceil((resendAt - now) / 1000));
  const strength = passwordStrength(password);
  const finalHere = (step === 'code' && purpose === 'login') || step === 'create';
  const label = step === 'start' ? (mode === 'login' ? 'Aage' : 'Code bhej') : step === 'code' ? (purpose === 'login' ? 'Login' : 'Verify') : purpose === 'new' ? 'Account bana' : 'Password set kar';

  return (
    <form onSubmit={submit} noValidate>
      {step === 'start' ? (
        <ModeSwitch mode={mode} onChange={switchMode} disabled={locked || busy} />
      ) : (
        <div className="flex items-center justify-between">
          <button type="button" onClick={back} disabled={locked || busy} className="-ml-2 rounded-full px-2 py-1 text-[11px] font-bold text-ink/55 transition hover:bg-white/60 hover:text-ink">
            ← {mode === 'login' ? 'Login' : 'Sign up'}
          </button>
          <span className="flex gap-1" aria-label={`Step ${stepNo} of ${total}`}>
            {Array.from({ length: total }, (_, i) => (
              <span key={i} className={`h-1.5 rounded-full transition-all duration-500 ${i < stepNo ? 'w-4 bg-indigo' : 'w-1.5 bg-ink/20'}`} />
            ))}
          </span>
        </div>
      )}

      <div key={`${mode}-${step}`} style={{ animation: 'stepIn .45s var(--ease-out-expo) both' }}>
        <h1 className={`mt-2.5 leading-[.95] font-black tracking-[-.02em] uppercase [font-stretch:125%] ${compact ? 'text-[26px]' : 'text-[32px]'}`}>{heading}</h1>
        <p className="mt-1.5 text-sm leading-snug break-words text-ink/70">{sub}</p>

        {step === 'start' && (
          <>
            <label className={`block ${compact ? 'mt-3' : 'mt-4'}`}>
              <span className="sr-only">Email</span>
              <input
                type="email"
                inputMode="email"
                autoComplete={mode === 'login' ? 'username' : 'email'}
                autoCapitalize="none"
                spellCheck={false}
                placeholder="tu@college.ac.in"
                value={email}
                disabled={locked}
                onChange={(e) => {
                  setEmail(e.target.value);
                  onError(null);
                  setSuggest(null);
                  setFix(null);
                }}
                onBlur={() => setFix((f) => f ?? suggestEmail(normaliseEmail(email)))}
                className={field}
              />
            </label>
            {fix && fix !== normaliseEmail(email) && (
              <button type="button" onClick={() => { setEmail(fix); setFix(null); onError(null); }} className="mt-1.5 rounded-full bg-indigo/10 px-3 py-1 text-[11px] font-bold text-indigo transition hover:bg-indigo/15" style={{ animation: 'pop .35s var(--ease-out-expo) both' }}>
                Kya matlab <u>{fix}</u> tha? Tap karke theek kar
              </button>
            )}
            {mode === 'login' && (
              <PasswordField value={password} onChange={(v) => { setPassword(v); onError(null); }} show={show} onShow={setShow} autoComplete="current-password" placeholder="Password" autoFocus={!!startEmail} disabled={locked} />
            )}
          </>
        )}

        {step === 'code' && (
          <>
            <CodeBoxes inputRef={codeRef} value={code} disabled={locked || busy} onChange={(v) => { setCode(v); onError(null); if (v.length === 6) void onCode(v); }} />
            {devCode && (
              <button type="button" onClick={() => { setCode(devCode); void onCode(devCode); }} className="mt-2 w-full rounded-xl border border-dashed border-ink/25 bg-white/50 px-3 py-1.5 text-left text-[11px] font-semibold text-ink/70 transition hover:bg-white">
                🧪 Test mode: email set nahi hai, isliye code yahan: <b className="tracking-[.2em]">{devCode}</b> (tap)
              </button>
            )}
            <div className="mt-2 flex items-center justify-end text-[11px] font-bold">
              {waitS > 0 ? (
                <span className="px-2 py-1 text-ink/45 tabular-nums">Naya code {waitS}s mein</span>
              ) : (
                <button type="button" disabled={busy} onClick={() => void sendCode(purpose)} className="rounded-full px-2 py-1 text-indigo transition hover:bg-white/60">Code dobara bhej ↻</button>
              )}
            </div>
          </>
        )}

        {step === 'create' && (
          <>
            <PasswordField value={password} onChange={(v) => { setPassword(v); onError(null); }} show={show} onShow={setShow} autoComplete="new-password" placeholder={`Password (${MIN_PASSWORD}+ letters)`} autoFocus disabled={locked} />
            <div className="mt-1.5 flex items-center gap-2" aria-live="polite">
              <span className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-ink/10">
                <span className="absolute inset-y-0 left-0 rounded-full transition-all duration-500" style={{ width: `${[6, 34, 67, 100][strength]}%`, background: ['#d64545', '#d64545', '#e0a321', '#30a46c'][strength] }} />
              </span>
              <span className="w-14 text-right text-[10px] font-bold text-ink/55">{['Chhota', 'Kamzor', 'Theek', 'Mast 💪'][strength]}</span>
            </div>
            <input
              type={show ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Wahi password dobara"
              value={password2}
              disabled={locked}
              onChange={(e) => { setPassword2(e.target.value); onError(null); }}
              className={`${field} mt-2`}
            />
          </>
        )}
      </div>

      {human.slot}

      {finalHere ? (
        submitButton(label, busy)
      ) : (
        <button type="submit" disabled={locked || busy} className="relative mt-3 flex h-12 w-full items-center justify-center overflow-hidden rounded-full bg-ink text-sm font-black tracking-[.18em] text-white uppercase shadow-[0_10px_30px_rgb(11_11_11/0.25)] transition-transform hover:-translate-y-0.5 active:scale-[.98] disabled:opacity-80 [font-stretch:115%]">
          {busy ? <Dots /> : <>{label} <span className="ml-2">→</span></>}
        </button>
      )}

      {suggest && step === 'start' && (
        <button type="button" onClick={() => switchMode(suggest)} className="mt-2 w-full rounded-full border border-indigo/30 bg-indigo/10 py-2 text-xs font-black tracking-wider text-indigo uppercase transition hover:bg-indigo/15" style={{ animation: 'pop .35s var(--ease-out-expo) both' }}>
          {suggest === 'signup' ? 'Sign up pe chal →' : 'Login pe chal →'}
        </button>
      )}
      {step === 'start' && mode === 'login' && !suggest && (
        <button type="button" disabled={busy} onClick={() => { if (!isValidEmail(email)) return badEmail(); if (!accountFor(email)) return fail('Is email ka account yahan nahi hai. Pehli baar? Sign up kar 👇', 'signup'); void sendCode('reset'); }} className="mt-2 w-full rounded-full py-1.5 text-[11px] font-bold text-ink/55 transition hover:bg-white/60 hover:text-ink">
          Password bhool gaya? Email code se naya bana
        </button>
      )}
      {step === 'start' && mode === 'signup' && (
        <p className="mt-3 text-[11px] leading-snug text-ink/55">
          Do check har login pe: tera password aur email pe ek code. Password sirf is device pe (locked) rehta hai. Cloud backup launch pe.
        </p>
      )}
    </form>
  );
}

/** Login | Sign up, with a white pill that slides between them. */
function ModeSwitch({ mode, onChange, disabled }: { mode: Mode; onChange: (m: Mode) => void; disabled: boolean }) {
  return (
    <div role="tablist" aria-label="Login or sign up" className="relative grid grid-cols-2 rounded-full bg-ink/[.07] p-1">
      <span
        aria-hidden
        className="absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-white shadow-[0_4px_14px_rgb(11_11_11/0.12)] transition-transform duration-500 ease-[cubic-bezier(.16,1,.3,1)]"
        style={{ transform: mode === 'signup' ? 'translateX(100%)' : 'none' }}
      />
      {(['login', 'signup'] as const).map((m) => (
        <button
          key={m}
          type="button"
          role="tab"
          aria-selected={mode === m}
          disabled={disabled}
          onClick={() => onChange(m)}
          className={`relative z-10 h-9 rounded-full text-[11px] font-black tracking-[.16em] uppercase transition-colors duration-300 [font-stretch:115%] ${mode === m ? 'text-ink' : 'text-ink/45 hover:text-ink/75'}`}
        >
          {m === 'login' ? '🔑 Login' : '✨ Sign up'}
        </button>
      ))}
    </div>
  );
}

export const field =
  'h-12 w-full rounded-2xl border border-white bg-white/80 px-4 text-[15px] font-semibold outline-none transition placeholder:font-normal placeholder:text-ink/35 focus:border-indigo focus:bg-white focus:shadow-[0_0_0_4px_rgb(91_61_245/0.18)]';

export function PasswordField({ value, onChange, show, onShow, ...rest }: { value: string; onChange: (v: string) => void; show: boolean; onShow: (v: boolean) => void; autoComplete: string; placeholder: string; autoFocus?: boolean; disabled?: boolean }) {
  return (
    <div className="relative mt-3">
      <input type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} className={`${field} pr-14`} {...rest} />
      <button type="button" onClick={() => onShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute top-1/2 right-2 grid size-9 -translate-y-1/2 place-items-center rounded-xl text-base transition hover:bg-ink/5">
        {show ? '🙈' : '👁️'}
      </button>
    </div>
  );
}

/**
 * Six boxes, one real input on top (so paste, phone autofill and the keyboard's code suggestion all
 * work). Each digit pops in as it's typed.
 */
export function CodeBoxes({ value, onChange, disabled, inputRef, secret, label = '6-digit code', autoFocus }: { value: string; onChange: (v: string) => void; disabled: boolean; inputRef?: React.RefObject<HTMLInputElement | null>; /** A PIN: dots, no autofill. */ secret?: boolean; label?: string; autoFocus?: boolean }) {
  const [focused, setFocused] = useState(false);
  return (
    <div className="relative mt-3">
      <div className="grid grid-cols-6 gap-1.5" aria-hidden>
        {Array.from({ length: 6 }, (_, i) => {
          const d = value[i];
          const active = focused && i === Math.min(value.length, 5);
          return (
            <span
              key={i}
              className={`grid h-12 place-items-center rounded-xl border bg-white/80 text-xl font-black tabular-nums transition-all duration-200 ${active ? 'border-indigo shadow-[0_0_0_3px_rgb(91_61_245/0.2)]' : d ? 'border-white' : 'border-white/70'}`}
            >
              {d ? (
                <span key={d + i} style={{ animation: 'pop .3s var(--ease-out-expo) both' }}>{secret ? '•' : d}</span>
              ) : active ? (
                <span className="h-5 w-0.5 bg-indigo" style={{ animation: 'caret 1s steps(1) infinite' }} />
              ) : null}
            </span>
          );
        })}
      </div>
      <input
        ref={inputRef}
        type={secret ? 'password' : 'text'}
        inputMode="numeric"
        autoComplete={secret ? 'off' : 'one-time-code'}
        autoFocus={autoFocus}
        aria-label={label}
        maxLength={6}
        disabled={disabled}
        value={value}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
        className="absolute inset-0 size-full cursor-text rounded-xl bg-transparent text-transparent caret-transparent opacity-0 outline-none"
      />
    </div>
  );
}

export function Dots() {
  return (
    <span className="flex gap-1" aria-label="Wait">
      {[0, 1, 2].map((i) => (
        <span key={i} className="size-1.5 rounded-full bg-white" style={{ animation: `pawHop .5s ${i * 0.12}s ease-in-out infinite` }} />
      ))}
    </span>
  );
}
