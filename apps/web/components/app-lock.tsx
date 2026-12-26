'use client';

/** The download version's app lock (ADR 0064): the gate around the app, and its card on Me. */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { inputClass, Sheet } from '@/components/ui';
import { lockNow, recheckLock, removeLock, touchLock, tryUnlock, useLock } from '@/lib/app-lock';
import { DOWNLOAD } from '@/lib/edition';
import { guideSurface } from '@/lib/mascots';
import { useAppData, useHydrated } from '@/lib/store';

export const AFTER_UNLOCK = 'kk:after-unlock';

/** Sheru's stage, then back to this screen. */
function setLock(router: ReturnType<typeof useRouter>): void {
  sessionStorage.setItem(AFTER_UNLOCK, location.pathname + location.search);
  router.push('/login');
}

export function AppLockGate({ children }: { children: ReactNode }) {
  return DOWNLOAD ? <Gate>{children}</Gate> : children;
}

function Gate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const hydrated = useHydrated();
  const { open } = useLock();

  useEffect(() => {
    if (!hydrated || open) return;
    sessionStorage.setItem(AFTER_UNLOCK, location.pathname + location.search);
    router.replace('/login');
  }, [hydrated, open, router]);

  useEffect(() => {
    const id = setInterval(recheckLock, 20_000);
    window.addEventListener('pointerdown', touchLock);
    window.addEventListener('keydown', touchLock);
    document.addEventListener('visibilitychange', recheckLock);
    return () => {
      clearInterval(id);
      window.removeEventListener('pointerdown', touchLock);
      window.removeEventListener('keydown', touchLock);
      document.removeEventListener('visibilitychange', recheckLock);
    };
  }, []);

  return open ? children : <div className="fixed inset-0 z-[90] bg-black" />;
}

/** Me: who you are here, and the lock. */
export function LockCard() {
  const hydrated = useHydrated();
  const lock = useLock();
  const router = useRouter();
  const name = useAppData().profile?.name;
  const [changing, setChanging] = useState(false);
  if (!hydrated) return <div className="h-40 rounded-[28px] bg-white/40" />;
  const pill = 'rounded-full px-4 py-2.5 text-xs font-black tracking-[.12em] uppercase transition-transform hover:-translate-y-0.5';
  return (
    <div className="relative overflow-hidden rounded-[28px] p-5 text-white" style={guideSurface('sheru')}>
      <p className="text-[10px] font-bold tracking-[.3em] text-white/60 uppercase">🦁 {name || 'You'}</p>
      <p className="mt-1.5 text-2xl leading-tight font-black uppercase [font-stretch:120%]">{lock.kind ? 'App lock is on 🔒' : 'Lock your app'}</p>
      <p className="mt-2 max-w-md text-sm text-white/70">
        {lock.kind ? `KYA KARU asks for your ${lock.kind === 'pin' ? 'PIN' : 'password'} each time it opens, and after 15 minutes unused.` : 'Set a PIN or password, asked each time KYA KARU opens.'}
      </p>
      <p className="mt-1 max-w-md text-[11px] text-white/55">It keeps room-mates out. It doesn’t scramble your data, so lock your laptop too.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => (lock.kind ? lockNow() : setLock(router))} className={`${pill} bg-white text-ink`}>
          {lock.kind ? '🔒 Lock now' : '🔒 Set a lock'}
        </button>
        {lock.kind && (
          <button type="button" onClick={() => setChanging(true)} className={`${pill} bg-white/15`}>
            Change or remove
          </button>
        )}
        <Link href="/welcome?edit=1" className={`${pill} bg-white/15`}>
          ✏️ My answers
        </Link>
      </div>
      {changing && <ChangeLock onClose={() => setChanging(false)} />}
    </div>
  );
}

function ChangeLock({ onClose }: { onClose: () => void }) {
  const { kind } = useLock();
  const router = useRouter();
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const act = async (then: 'change' | 'remove') => {
    if (busy || !value) return;
    setBusy(true);
    const r = await tryUnlock(value).catch(() => 'wrong' as const);
    setBusy(false);
    setValue('');
    if (r !== 'ok') return setError(r === 'wait' ? 'Too many wrong tries. Wait 30 seconds.' : 'That’s not right. Try again.');
    removeLock(true);
    onClose();
    if (then === 'change') setLock(router);
  };
  return (
    <Sheet open onClose={onClose} title="Change or remove the lock">
      <form className="space-y-3 text-ink" onSubmit={(e: FormEvent) => { e.preventDefault(); void act('change'); }}>
        <label className="block text-sm font-bold">
          Your current {kind === 'pin' ? 'PIN' : 'password'}
          <input autoFocus type="password" autoComplete="off" inputMode={kind === 'pin' ? 'numeric' : undefined} value={value} onChange={(e) => { setValue(e.target.value); setError(''); }} className={`${inputClass} mt-1.5`} />
        </label>
        <p role="alert" className="min-h-5 text-sm font-bold text-must">{error}</p>
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={busy || !value} className="rounded-full bg-indigo px-5 py-3 text-xs font-black tracking-wider text-white uppercase disabled:opacity-50">Set a new one</button>
          <button type="button" disabled={busy || !value} onClick={() => void act('remove')} className="rounded-full bg-white px-5 py-3 text-xs font-black tracking-wider uppercase disabled:opacity-50">Remove the lock</button>
        </div>
      </form>
    </Sheet>
  );
}

/** The side menu's row, where the full version shows the account. */
export function LockRow() {
  const hydrated = useHydrated();
  const { kind } = useLock();
  const router = useRouter();
  if (!hydrated) return <div className="h-14" />;
  return (
    <button type="button" onClick={() => (kind ? lockNow() : setLock(router))} className="group flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-all duration-300 hover:bg-white/70">
      <span className="grid size-9 place-items-center rounded-full bg-ink text-base transition-transform duration-300 group-hover:rotate-12">🔒</span>
      <span>
        <span className="block text-sm leading-tight font-bold">{kind ? 'Lock now' : 'Set a lock'}</span>
        <span className="block text-[11px] text-mute">{kind ? 'Asks your ' + (kind === 'pin' ? 'PIN' : 'password') + ' to reopen' : 'PIN or password'}</span>
      </span>
    </button>
  );
}
