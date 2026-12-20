'use client';

/**
 * Bunty on Telegram (ADR 0056): connect, pick the reminder times, send a test, disconnect.
 * Bunty there only reminds and records: a morning plan, a trip reminder, and evening buttons to
 * mark classes. Taps reach KYA KARU the next time it's open.
 */
import { useEffect, useMemo, useState } from 'react';
import { QrCode } from '@/components/qr-code';
import { Button, PageHeader, Segmented, Toggle } from '@/components/ui';
import { syncTelegram } from '@/components/telegram-sync';
import { botPrefs, buildBotFeed } from '@/lib/bot-feed';
import { buntyPrefs } from '@/lib/bunty';
import { buntySay } from '@/lib/bunty-bus';
import { useBuntyPlan } from '@/lib/bunty-plan';
import { localToday, useModel } from '@/lib/model';
import { updateData, useAppData, useHydrated } from '@/lib/store';
import { DEFAULT_BOT_PREFS, type BotPrefs, type PlanAt } from '@kyakaru/core/bot';

const TG = '#229ED9';
const BUNTY = '#ff6a2b';
const TRIP_DAYS = [1, 2, 3, 5, 7] as const;

type Problem = 'bot-off' | 'bot-down' | 'failed' | null;
interface BotStatus { online: boolean; username?: string; test?: boolean }

export default function TelegramPage() {
  const data = useAppData();
  const hydrated = useHydrated();
  const today = localToday();
  const model = useModel(data, today);
  const plan = useBuntyPlan(model, data, today);
  const feed = useMemo(() => buildBotFeed(data, model, plan, today), [data, model, plan, today]);
  const [link, setLink] = useState<string | null>(null);
  /** tg:// opens the Telegram app itself (phone or desktop); t.me is the web fallback. */
  const [appLink, setAppLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem>(null);
  const [status, setStatus] = useState<BotStatus | null>(null);

  // Is Bunty's bot running (real, or test mode)? Checked now and every 15 seconds.
  useEffect(() => {
    let live = true;
    const check = () => fetch('/api/bot/status', { cache: 'no-store' }).then((r) => r.json()).then((j: BotStatus) => live && setStatus(j)).catch(() => live && setStatus({ online: false }));
    check();
    const t = window.setInterval(check, 15000);
    return () => { live = false; window.clearInterval(t); };
  }, []);

  const tg = data.telegram;
  const waiting = !!tg?.token && !tg.connected;

  // While waiting for Start in Telegram, check every 3 seconds.
  useEffect(() => {
    if (!waiting) return;
    const t = window.setInterval(async () => {
      const r = await syncTelegram(feed);
      if (r === 'gone') updateData((d) => ({ ...d, telegram: undefined }));
      else if (r?.linked) {
        updateData((d) => (d.telegram ? { ...d, telegram: { ...d.telegram, connected: true, ...(r.firstName ? { firstName: r.firstName } : {}) } } : d));
        buntySay({ tone: 'cheer', title: 'Telegram connected 📲', text: buntyPrefs(data).lang === 'english' ? 'I’ll send your plan every morning. Tap to mark in the evening.' : 'Ab subah plan bhejunga, shaam ko tap karke mark kar.' }, { asked: true });
      }
    }, 3000);
    return () => window.clearInterval(t);
  }, [waiting, feed, data]);

  if (!hydrated) return null;
  const en = buntyPrefs(data).lang === 'english';
  const prefs = botPrefs(data);
  const setPrefs = (patch: Partial<BotPrefs>) => updateData((d) => (d.telegram ? { ...d, telegram: { ...d.telegram, prefs: { ...DEFAULT_BOT_PREFS, ...d.telegram.prefs, ...patch } } } : d));

  const call = async (action: string, body: unknown) => {
    const res = await fetch(`/api/bot/${action}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { ok: res.ok, status: res.status, json };
  };

  const connect = async () => {
    setBusy(true);
    setProblem(null);
    try {
      const r = await call('link', {});
      if (!r.ok || typeof r.json.token !== 'string') {
        setProblem(r.json.error === 'bot-off' ? 'bot-off' : r.json.error === 'bot-down' ? 'bot-down' : 'failed');
        return;
      }
      const url = String(r.json.url);
      updateData((d) => ({ ...d, telegram: { token: String(r.json.token), prefs: botPrefs(d) } }));
      setLink(url);
      const app = typeof r.json.username === 'string' && typeof r.json.code === 'string' ? `tg://resolve?domain=${r.json.username}&start=${r.json.code}` : url;
      setAppLink(app);
      // Straight into the Telegram app, Bunty's chat open with Start ready. This page stays and waits.
      window.location.href = app;
    } catch {
      setProblem('bot-down');
    } finally {
      setBusy(false);
    }
  };

  const disconnect = async () => {
    if (tg?.token) await call('unlink', { token: tg.token }).catch(() => {});
    updateData((d) => ({ ...d, telegram: undefined }));
    setLink(null);
  };

  const test = async (kind: 'morning' | 'evening') => {
    if (!tg?.token) return;
    setBusy(true);
    await syncTelegram(feed);
    const r = await call('test', { token: tg.token, kind }).catch(() => null);
    setBusy(false);
    buntySay(
      r?.ok
        ? kind === 'morning'
          ? { tone: 'ok', title: en ? 'Sent 📲' : 'Bheja 📲', text: en ? 'Check Telegram: the morning plan is there.' : 'Telegram dekh: subah wala plan wahan hai.' }
          : { tone: 'ok', title: en ? 'Sent 📲' : 'Bheja 📲', text: en ? 'Check Telegram: tap the buttons to mark. It shows up here in a few seconds.' : 'Telegram dekh: button daba ke mark kar. Yahan kuch second mein dikhega.' }
        : { tone: 'warn', title: en ? 'Couldn’t send' : 'Nahi gaya', text: en ? 'The bot isn’t reachable right now. Try in a minute.' : 'Bot abhi nahi mil raha. Ek minute baad try kar.' },
      { asked: true },
    );
  };

  return (
    <main className="stagger space-y-5">
      <div style={{ '--i': 0 } as React.CSSProperties}>
        <PageHeader
          back="/attendance"
          eyebrow="Attendance · Bunty outside the app"
          title={
            <>
              Bunty on
              <br />
              <span style={{ color: TG }}>Telegram</span>
            </>
          }
          action={<span className="mb-1 text-5xl animate-bob">📲</span>}
        />
      </div>

      <div className="space-y-5 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start lg:gap-8 lg:space-y-0">
        {/* What it does, with a live-looking chat */}
        <section
          style={{ '--i': 1, background: `radial-gradient(120% 90% at 100% 0%, ${TG}55, transparent 60%), radial-gradient(90% 70% at 0% 100%, ${BUNTY}44, transparent 60%), linear-gradient(135deg,#0b0b0b,#10161c)` } as React.CSSProperties}
          className="relative overflow-hidden rounded-[28px] p-5 text-white shadow-[0_20px_50px_rgb(11_11_11/0.25)]"
        >
          <p className="text-[10px] font-bold tracking-[.3em] text-white/60 uppercase">🐓 Bunty · reminders on your phone</p>
          <p className="mt-2 max-w-[44ch] text-sm text-white/75">
            {en
              ? 'Without opening the app: your day plan each morning, a ticket reminder before trips, and tap-to-mark buttons in the evening. Bunty doesn’t chat there: he reminds and notes down.'
              : 'Bina app khole: subah ka plan, trip se pehle ticket reminder, aur shaam ko tap karke mark. Wahan Bunty chat nahi karta: bas yaad dilata hai aur note karta hai.'}
          </p>
          <ChatPreview en={en} />
        </section>

        <div className="space-y-5">
          {/* Connect / status */}
          <section style={{ '--i': 2 } as React.CSSProperties} className="space-y-3 rounded-[24px] bg-bone-2 p-5 shadow-[0_1px_0_var(--color-line)]">
            <StatusChip status={status} en={en} />
            {!tg?.token && (
              <>
                <p className="font-black uppercase [font-stretch:115%]">{en ? 'Connect in 2 taps' : '2 tap mein connect'}</p>
                <ol className="space-y-1.5 text-sm text-ink/75">
                  <li>1. {en ? 'Tap “Connect Telegram”. Telegram opens.' : '“Connect Telegram” daba. Telegram khulega.'}</li>
                  <li>2. {en ? 'Tap Start there. Done.' : 'Wahan Start daba. Ho gaya.'}</li>
                </ol>
                <Button onClick={connect} disabled={busy} className="w-full text-white" style={{ background: TG }}>
                  {busy ? '…' : <>✈️ Connect Telegram</>}
                </Button>
                {problem && (
                  <p className="rounded-2xl bg-must/10 px-4 py-3 text-sm font-semibold text-must">
                    {problem === 'bot-off'
                      ? en ? 'The Telegram bot isn’t set up on this server yet.' : 'Is server pe Telegram bot abhi set nahi hai.'
                      : en ? 'Bunty’s Telegram service isn’t reachable right now. Try in a minute.' : 'Bunty ki Telegram service abhi nahi mil rahi. Ek minute baad try kar.'}
                  </p>
                )}
              </>
            )}

            {waiting && (
              <div className="space-y-3">
                <p className="flex items-center gap-2 font-black uppercase [font-stretch:115%]">
                  <span className="size-2.5 animate-pulse rounded-full" style={{ background: TG }} /> {en ? 'Waiting for Start…' : 'Start ka wait…'}
                </p>
                <p className="text-sm text-ink/70">{en ? 'In Telegram, tap Start in the chat with Bunty. This page updates by itself.' : 'Telegram mein Bunty ki chat mein Start daba. Ye page apne aap update hoga.'}</p>
                {link && (
                  <div className="flex items-center gap-4 rounded-2xl bg-white/70 p-3">
                    <QrCode text={link} size={120} label={en ? 'QR code to open Bunty in Telegram' : 'Telegram mein Bunty kholne ka QR code'} />
                    <p className="text-sm leading-snug text-ink/70">
                      <b className="text-ink">{en ? 'On your phone?' : 'Phone pe?'}</b>{' '}
                      {en ? 'Scan this with the camera. Telegram opens Bunty; tap Start.' : 'Camera se ye scan kar. Telegram mein Bunty khulega, Start daba.'}
                    </p>
                  </div>
                )}
                {appLink && (
                  <a href={appLink} className="flex h-12 items-center justify-center rounded-full text-[12px] font-bold tracking-wider text-white uppercase transition hover:brightness-110" style={{ background: TG }}>
                    ✈️ {en ? 'Open the Telegram app' : 'Telegram app khol'}
                  </a>
                )}
                {link && (
                  <a href={link} target="_blank" rel="noopener" className="block text-center text-xs font-bold text-ink/55 underline-offset-2 hover:text-ink hover:underline">
                    {en ? 'App didn’t open? Open in the browser ↗' : 'App nahi khula? Browser mein khol ↗'}
                  </a>
                )}
                <button type="button" onClick={disconnect} className="w-full text-xs font-bold text-ink/50 hover:text-ink">
                  {en ? 'Cancel' : 'Rehne de'}
                </button>
              </div>
            )}

            {tg?.connected && (
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 font-black uppercase [font-stretch:115%]">
                    <span className="grid size-6 place-items-center rounded-full bg-skip text-xs text-white">✓</span> {en ? 'Connected' : 'Connected hai'}
                  </p>
                  {tg.firstName && <p className="mt-0.5 truncate text-sm text-ink/60">Telegram: {tg.firstName}</p>}
                </div>
              </div>
            )}
            {tg?.connected && (
              <div className="grid grid-cols-2 gap-2">
                <Button variant="soft" onClick={() => void test('morning')} disabled={busy} className="text-[12px]">
                  ☀️ {en ? 'Morning one now' : 'Subah wala abhi'}
                </Button>
                <Button variant="soft" onClick={() => void test('evening')} disabled={busy} className="text-[12px]">
                  🌙 {en ? 'Mark buttons now' : 'Mark wale abhi'}
                </Button>
              </div>
            )}
          </section>

          {/* Times */}
          {tg?.token && (
            <section style={{ '--i': 3 } as React.CSSProperties} className="space-y-1 rounded-[24px] bg-bone-2 p-2 shadow-[0_1px_0_var(--color-line)]">
              <Row
                emoji="☀️"
                title={en ? 'Day plan' : 'Roz ka plan'}
                does={en ? 'Which classes to attend: 🔴 must go · 🟡 your call · 🟢 can skip' : 'Kaunsi class jaani hai: 🔴 jaana padega · 🟡 teri marzi · 🟢 skip'}
                on={prefs.morningOn}
                onToggle={(v) => setPrefs({ morningOn: v })}
              >
                <PlanAtPicker prefs={prefs} en={en} onChange={setPrefs} />
              </Row>
              <Row
                emoji="🎫"
                title={en ? 'Trip reminder' : 'Trip reminder'}
                does={en ? 'Book your tickets, this many days before' : 'Ticket book kar, itne din pehle'}
                on={prefs.tripOn}
                onToggle={(v) => setPrefs({ tripOn: v })}
              >
                <Segmented size="sm" label={en ? 'Days before' : 'Din pehle'} value={prefs.tripDays} options={TRIP_DAYS.map((n) => ({ value: n, label: `${n}d` }))} onChange={(n) => setPrefs({ tripDays: n })} />
              </Row>
              <Row
                emoji="📝"
                title={en ? 'Evening mark buttons' : 'Shaam ke mark buttons'}
                does={en ? 'Tap per class: ✅ went · ❌ bunk · 🚫 no class · ✚ leave · 🏖️ holiday' : 'Har class pe tap: ✅ gaya · ❌ bunk · 🚫 no class · ✚ leave · 🏖️ chhutti'}
                on={prefs.eveningOn}
                onToggle={(v) => setPrefs({ eveningOn: v })}
              >
                <TimeInput value={prefs.evening} onChange={(v) => setPrefs({ evening: v })} label={en ? 'Evening time' : 'Shaam ka time'} />
              </Row>
            </section>
          )}

          <section style={{ '--i': 4 } as React.CSSProperties} className="space-y-2 rounded-[24px] border-2 border-dashed border-ink/10 p-5 text-sm text-ink/70">
            <p className="font-bold text-ink">{en ? 'How marks reach KYA KARU' : 'Marks KYA KARU tak kaise aate hain'}</p>
            <p>{en ? 'Bunty notes every tap (and typed lines like “aaj DBMS nahi gaya”). The next time you open KYA KARU, they’re marked, and your plan and graphs update.' : 'Bunty har tap note karta hai (aur aise likha bhi: “aaj DBMS nahi gaya”). Agli baar KYA KARU kholte hi mark ho jaata hai, aur plan aur graph update.'}</p>
            <p className="text-xs text-ink/50">{en ? 'The bot gets only the next 7 days’ class names, times, Bunty’s call and your overall %. Never your email or password.' : 'Bot ko sirf agle 7 din ki classes ke naam, time, Bunty ki call aur overall % milta hai. Email ya password kabhi nahi.'}</p>
            {tg?.token && (
              <button type="button" onClick={disconnect} className="pt-1 text-xs font-bold text-must hover:underline">
                {en ? 'Disconnect Telegram' : 'Telegram disconnect kar'}
              </button>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}

/** Is Bunty's Telegram bot running? Real bot, test mode (no token yet), or off. */
function StatusChip({ status, en }: { status: BotStatus | null; en: boolean }) {
  if (!status) return null;
  const [dot, text] = !status.online
    ? ['bg-must', en ? 'Bot is off right now' : 'Bot abhi band hai']
    : status.test
      ? ['bg-call', en ? 'Test mode: the bot has no Telegram token yet' : 'Test mode: bot ka Telegram token abhi nahi daala']
      : ['bg-skip', `${en ? 'Bot online' : 'Bot online hai'} · @${status.username}`];
  return (
    <p className="flex items-center gap-2 text-[11px] font-bold tracking-wide text-ink/60" aria-live="polite">
      <span className={`relative size-2 rounded-full ${dot}`}>
        {status.online && <span className={`absolute inset-0 animate-ping rounded-full ${dot} opacity-60`} />}
      </span>
      {text}
    </p>
  );
}

function Row({ emoji, title, does, on, onToggle, children }: { emoji: string; title: string; does: string; on: boolean; onToggle: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <div className="rounded-[18px] bg-white/50 p-4 transition-colors hover:bg-white/80">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-bold">
            {emoji} {title}
          </p>
          <p className="mt-0.5 text-xs break-words text-ink/60">{does}</p>
        </div>
        <Toggle checked={on} onChange={onToggle} label={title} />
      </div>
      <div className={`mt-3 transition-opacity ${on ? '' : 'pointer-events-none opacity-40'}`}>{children}</div>
    </div>
  );
}

/** When the plan arrives: the night before, a morning time, or before the first class (founder, 2026-12-20). */
function PlanAtPicker({ prefs, en, onChange }: { prefs: BotPrefs; en: boolean; onChange: (p: Partial<BotPrefs>) => void }) {
  const at: PlanAt = prefs.planAt ?? 'morning';
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Segmented
        size="sm"
        label={en ? 'When' : 'Kab'}
        value={at}
        options={[
          { value: 'night', label: en ? '🌙 Night before' : '🌙 Raat ko' },
          { value: 'morning', label: en ? '☀️ Morning' : '☀️ Subah' },
          { value: 'before', label: en ? '⏰ Before class' : '⏰ Class se pehle' },
        ]}
        onChange={(v) => onChange({ planAt: v })}
      />
      {at === 'night' && <TimeInput value={prefs.night ?? '21:30'} onChange={(v) => onChange({ night: v })} label={en ? 'Night time' : 'Raat ka time'} />}
      {at === 'morning' && <TimeInput value={prefs.morning} onChange={(v) => onChange({ morning: v })} label={en ? 'Morning time' : 'Subah ka time'} />}
      {at === 'before' && (
        <Segmented
          size="sm"
          label={en ? 'How long before' : 'Kitna pehle'}
          value={prefs.beforeMins ?? 60}
          options={BEFORE_MINS.map((m) => ({ value: m, label: m < 60 ? `${m}m` : `${m / 60}h` }))}
          onChange={(m) => onChange({ beforeMins: m })}
        />
      )}
    </div>
  );
}

const BEFORE_MINS = [30, 60, 90, 120] as const;

function TimeInput({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <input
      type="time"
      aria-label={label}
      value={value}
      onChange={(e) => /^\d{2}:\d{2}$/.test(e.target.value) && onChange(e.target.value)}
      className="h-11 rounded-2xl border border-white bg-white px-4 text-[15px] font-bold tabular-nums outline-none focus:border-indigo focus:shadow-[0_0_0_4px_rgb(91_61_245/0.18)]"
    />
  );
}

/** Three Telegram-style bubbles sliding in one after another, like the real messages. */
function ChatPreview({ en }: { en: boolean }) {
  const bubble = 'max-w-[92%] rounded-2xl rounded-tl-sm bg-white/95 px-3.5 py-2.5 text-[12.5px] leading-snug text-ink shadow-lg';
  return (
    <div className="mt-4 space-y-2.5" aria-label="What Bunty sends on Telegram">
      <div className={bubble} style={{ animation: 'extToast .7s var(--ease-out-expo) .2s both' }}>
        <p className="font-bold">☀️ {en ? 'Today' : 'Aaj ka plan'} · Mon, 21 Dec</p>
        <p className="mt-1">🔴 9:00 AM <b>DBMS</b> ⭐ · {en ? 'must go' : 'jaana padega'}</p>
        <p>🟡 10:50 AM <b>OS</b> · {en ? 'your call' : 'teri marzi'}</p>
        <p>🟢 12:00 PM <b>Maths</b> · {en ? 'can skip' : 'skip kar sakta hai'}</p>
        <p className="mt-1 text-[10px] text-ink/45">7:30 AM</p>
      </div>
      <div className={bubble} style={{ animation: 'extToast .7s var(--ease-out-expo) .9s both' }}>
        <p className="font-bold">🎫 {en ? 'Trip in 2 days' : 'Trip 2 din mein'}: Fri, 25 Dec</p>
        <p className="mt-1">{en ? 'Not booked yet? Book your tickets now.' : 'Ticket book nahi kiya? Abhi kar le.'}</p>
      </div>
      <div className={bubble} style={{ animation: 'extToast .7s var(--ease-out-expo) 1.6s both' }}>
        <p className="font-bold">📝 {en ? 'Mark today’s classes' : 'Aaj ki classes mark kar'}</p>
        <p className="mt-1 text-[11px] text-ink/60">DBMS · 9:00 AM</p>
        <div className="mt-1 grid grid-cols-4 gap-1 text-center text-[10.5px] font-bold">
          {['✅ Gaya', '❌ Bunk', '🚫 No class', '✚ Leave'].map((b, i) => (
            <span key={b} className={`rounded-lg py-1.5 ${i === 0 ? 'bg-[#229ED9] text-white' : 'bg-[#229ED9]/10 text-[#1a7fb0]'}`}>
              {b}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
