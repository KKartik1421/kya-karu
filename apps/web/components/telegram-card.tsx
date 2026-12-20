'use client';

/** Me page: Bunty on Telegram (ADR 0056), with its state on this account. */
import Link from 'next/link';
import { useAppData, useHydrated } from '@/lib/store';

export function TelegramCard() {
  const hydrated = useHydrated();
  const tg = useAppData().telegram;
  const status = !hydrated ? '' : tg?.connected ? `✓ Connected${tg.firstName ? ` · ${tg.firstName}` : ''}` : tg?.token ? 'Waiting for Start…' : 'Not connected';
  return (
    <Link
      href="/attendance/telegram"
      className="group relative flex items-center gap-4 overflow-hidden rounded-[28px] p-5 text-white transition-all duration-500 hover:-translate-y-0.5 hover:shadow-[0_20px_50px_rgb(34_158_217/0.25)]"
      style={{ background: 'radial-gradient(120% 90% at 100% 0%, #229ED966, transparent 60%), radial-gradient(90% 80% at 0% 100%, #ff6a2b33, transparent 60%), linear-gradient(135deg,#0b0b0b,#10161c)' }}
    >
      <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-[#229ED9] text-3xl transition-transform duration-500 group-hover:-rotate-12 group-hover:scale-110">✈️</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[10px] font-bold tracking-[.3em] text-white/60 uppercase">Telegram bot</span>
        <span className="block text-xl leading-tight font-black uppercase [font-stretch:120%]">
          Bunty on <span className="text-[#229ED9]">Telegram</span>
        </span>
        <span className="mt-0.5 block text-xs text-white/65">Morning plan, trip reminders, tap to mark. No chat.</span>
        <span className={`mt-1.5 block text-[11px] font-bold ${tg?.connected ? 'text-[#5ee0a0]' : 'text-white/85'}`}>{status}</span>
      </span>
      <span className="text-xl transition-transform group-hover:translate-x-1">→</span>
    </Link>
  );
}
