'use client';

/**
 * The form on Sheru's stage in the download version (ADR 0064): set a PIN or password the first
 * time, then enter it at every opening. Forgot it? The rescue code, shown once when the lock is
 * made, opens the app and lets the student choose a new one.
 */
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { isWeakPin, newRescueCode, removeLock, saveLock, tryUnlock, useLock, waitSeconds, type LockKind } from '@/lib/app-lock';
import { MIN_PASSWORD } from '@/lib/password';
import { CodeBoxes, PasswordField, field } from './auth-steps';

type Step = 'unlock' | 'rescue' | 'new' | 'again' | 'code';

const TITLE: Record<Step, string> = { unlock: 'Lock khol', rescue: 'Rescue code', new: 'App pe lock?', again: 'Ek baar aur', code: 'Ye likh le' };

export function LockSteps({ name, locked, onError, onDone, submitButton }: { name?: string; locked: boolean; onError: (m: string | null) => void; onDone: (kind: 'made' | 'opened' | 'skipped') => void; submitButton: (label: string, busy: boolean) => ReactNode }) {
  const lock = useLock();
  const [step, setStep] = useState<Step>(lock.kind ? 'unlock' : 'new');
  const [kind, setKind] = useState<LockKind>(lock.kind ?? 'pin');
  const [value, setValue] = useState('');
  const [first, setFirst] = useState('');
  const [show, setShow] = useState(false);
  const [rescue, setRescue] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(waitSeconds);
  const off = locked || busy || (wait > 0 && (step === 'unlock' || step === 'rescue'));

  useEffect(() => {
    const id = setInterval(() => setWait(waitSeconds()), 500);
    return () => clearInterval(id);
  }, []);

  // A wrong try empties the field: ready to type again without a click.
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!off) form.current?.querySelector('input')?.focus();
  }, [off]);

  const go = (s: Step) => {
    setStep(s);
    setValue('');
    onError(null);
  };
  const type = (v: string) => {
    setValue(v);
    onError(null);
  };

  const submit = async (v = value) => {
    if (off) return;
    if (step === 'unlock' || step === 'rescue') {
      if (!v) return;
      setBusy(true);
      const r = await tryUnlock(v, step === 'rescue' ? 'rescue' : 'secret').catch(() => 'wrong' as const);
      setBusy(false);
      if (r === 'ok') return step === 'rescue' ? go('new') : onDone('opened');
      setValue('');
      setWait(waitSeconds());
      return onError(r === 'wait' ? 'Bahut baar galat. 30 second ruk ja.' : step === 'rescue' ? 'Ye code sahi nahi hai.' : kind === 'pin' ? 'Galat PIN. Phir se try kar.' : 'Galat password. Phir se try kar.');
    }
    if (step === 'new') {
      if (kind === 'pin' && !/^\d{6}$/.test(v)) return onError('PIN 6 digit ka chahiye.');
      if (kind === 'pin' && isWeakPin(v)) return onError('Ye PIN sab guess kar lenge. Doosra soch.');
      if (kind === 'password' && v.length < MIN_PASSWORD) return onError(`Password kam se kam ${MIN_PASSWORD} letters ka rakh.`);
      setFirst(v);
      return go('again');
    }
    if (step === 'again') {
      if (v !== first) {
        go('new');
        return onError('Dono alag nikle. Shuru se daal.');
      }
      setRescue(newRescueCode());
      return go('code');
    }
    setBusy(true);
    try {
      await saveLock(kind, first, rescue);
      onDone('made');
    } catch {
      setBusy(false);
      onError('Lock save nahi hua. Browser ki storage full ya band hai.');
    }
  };

  const secretField = (placeholder: string, fresh: boolean) =>
    kind === 'pin' ? (
      <CodeBoxes key={step} secret label={placeholder} autoFocus value={value} disabled={off} onChange={(v) => { type(v); if (v.length === 6) void submit(v); }} />
    ) : (
      <PasswordField key={step} value={value} onChange={type} show={show} onShow={setShow} autoComplete={fresh ? 'new-password' : 'current-password'} placeholder={placeholder} autoFocus disabled={off} />
    );

  return (
    <form ref={form} onSubmit={(e: FormEvent) => { e.preventDefault(); void submit(); }}>
      <p className="text-[10px] font-bold tracking-[.3em] text-ink/60 uppercase">🦁 Sheru · App lock</p>
      <h1 className="mt-1.5 text-[30px] leading-[.95] font-black tracking-[-.02em] uppercase [font-stretch:125%]">{TITLE[step]}</h1>
      <div key={step} style={{ animation: 'fadeIn .35s both' }}>
        {step === 'unlock' && (
          <>
            <p className="mt-2 text-sm text-ink/70">Wapas aa gaya{name ? `, ${name}` : ''}! {kind === 'pin' ? 'Apna PIN daal.' : 'Apna password daal.'}</p>
            {secretField(kind === 'pin' ? 'Your 6-digit PIN' : 'Password', false)}
          </>
        )}
        {step === 'rescue' && (
          <>
            <p className="mt-2 text-sm text-ink/70">Lock lagate waqt jo code dikhaya tha, woh daal.</p>
            <input autoFocus aria-label="Rescue code" placeholder="XXXX-XXXX-XXXX" autoComplete="off" value={value} disabled={off} onChange={(e) => type(e.target.value.toUpperCase())} className={`${field} mt-3 tracking-[.12em]`} />
            <p className="mt-2 text-[11px] leading-snug text-ink/60">Code bhi nahi hai? Tab browser mein is site ka data clear karna padega. Plan bhi jaayega; backup file ho toh wapas aa jaayega.</p>
          </>
        )}
        {step === 'new' && (
          <>
            <p className="mt-2 text-sm text-ink/70">Room-mate tera plan na dekhe. App khulte hi ye poochunga.</p>
            <div role="radiogroup" aria-label="Lock type" className="mt-3 grid grid-cols-2 gap-1 rounded-full bg-ink/[.07] p-1">
              {(['pin', 'password'] as const).map((k) => (
                <button key={k} type="button" role="radio" aria-checked={kind === k} disabled={off} onClick={() => { setKind(k); type(''); }} className={`h-9 rounded-full text-[11px] font-black tracking-[.14em] uppercase transition-all duration-300 ${kind === k ? 'bg-white text-ink shadow-[0_4px_14px_rgb(11_11_11/0.12)]' : 'text-ink/60 hover:text-ink'}`}>
                  {k === 'pin' ? '🔢 PIN' : '🔑 Password'}
                </button>
              ))}
            </div>
            <div key={kind}>{secretField(kind === 'pin' ? 'New 6-digit PIN' : `Password (${MIN_PASSWORD}+ letters)`, true)}</div>
          </>
        )}
        {step === 'again' && (
          <>
            <p className="mt-2 text-sm text-ink/70">{kind === 'pin' ? 'Wahi PIN dobara daal.' : 'Wahi password dobara daal.'}</p>
            {secretField(kind === 'pin' ? 'Same PIN again' : 'Same password again', true)}
          </>
        )}
        {step === 'code' && (
          <>
            <p className="mt-2 text-sm text-ink/70">Lock bhool gaya toh sirf ye code kaam aayega. <b className="text-ink">Dobara nahi dikhega.</b></p>
            <button
              type="button"
              onClick={() => void navigator.clipboard?.writeText(rescue).then(() => setCopied(true), () => {})}
              className="mt-3 w-full rounded-2xl border-2 border-dashed border-indigo/40 bg-white/80 py-3 text-center transition hover:bg-white"
              style={{ animation: 'pop .45s var(--ease-out-expo) both' }}
            >
              <span className="block text-lg font-black tracking-[.1em] tabular-nums select-text">{rescue}</span>
              <span className="text-[11px] font-bold text-indigo">{copied ? 'Copy ho gaya ✓' : 'Tap to copy'}</span>
            </button>
          </>
        )}
      </div>
      {submitButton(wait > 0 && (step === 'unlock' || step === 'rescue') ? `Ruk ${wait}s` : { unlock: 'Khol', rescue: 'Check kar', new: 'Aage', again: 'Aage', code: 'Likh liya, chal' }[step], busy)}
      {step === 'unlock' && <Quiet onClick={() => go('rescue')}>{kind === 'pin' ? 'PIN' : 'Password'} bhool gaya?</Quiet>}
      {step === 'rescue' && <Quiet onClick={() => go('unlock')}>‹ Wapas</Quiet>}
      {step === 'again' && <Quiet onClick={() => go('new')}>‹ Badalna hai</Quiet>}
      {step === 'new' && (
        <Quiet
          disabled={locked}
          onClick={() => {
            try {
              removeLock(true);
              onDone('skipped');
            } catch {
              onError('Browser ki storage full ya band hai.');
            }
          }}
        >
          Lock nahi chahiye
        </Quiet>
      )}
    </form>
  );
}

function Quiet({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick} className="mt-2 w-full rounded-full py-1.5 text-[11px] font-bold text-ink/60 transition hover:bg-white/60 hover:text-ink">
      {children}
    </button>
  );
}
