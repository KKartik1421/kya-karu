'use client';

import { useState } from 'react';
import { Button, Sheet, inputClass } from '@/components/ui';
import { maskKey, saveKey, useSavedKey } from '@/lib/ai-key';
import { MODEL_PATTERN, PROVIDERS, providerById, type ProviderId } from '@/lib/photo/providers';

/**
 * "Use your own AI" (ADR 0025): the student adds an API key from Gemini, ChatGPT,
 * Claude or DeepSeek, and photo reading is billed to that key, never to KYA KARU.
 */
export function AiKeySheet({ onClose }: { onClose: () => void }) {
  const saved = useSavedKey();
  const [provider, setProvider] = useState<ProviderId>(saved?.provider ?? 'gemini');
  const [key, setKey] = useState('');
  const [show, setShow] = useState(false);
  const [model, setModel] = useState(saved?.model ?? '');
  const [first, setFirst] = useState(saved?.first ?? false);
  const p = providerById(provider)!;

  const trimmed = key.trim();
  const keyOk = trimmed.length >= 10 && !/\s/.test(trimmed);
  const modelOk = model === '' || MODEL_PATTERN.test(model);
  // Changing only the settings keeps the key already saved.
  const sameProvider = saved?.provider === provider;
  const canSave = modelOk && (keyOk || (sameProvider && trimmed === ''));

  const save = () => {
    saveKey({ provider, key: keyOk ? trimmed : saved!.key, model: model.trim(), first });
    onClose();
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title="Use your own AI"
      footer={
        <div className="flex gap-2">
          {saved && (
            <Button
              variant="soft"
              onClick={() => {
                saveKey(null);
                onClose();
              }}
            >
              Remove key
            </Button>
          )}
          <Button variant="accent" className="flex-1" disabled={!canSave} onClick={save}>
            Save on this phone ✓
          </Button>
        </div>
      }
    >
      <p className="text-sm leading-relaxed text-mute">
        Photos are read free on your phone. <b className="text-ink">Your own AI key</b> is the backup for messy ones, and it lets you talk to Bunty about anything. It uses
        your key, not KYA KARU&apos;s. These are small jobs: a free Gemini key is usually enough.
      </p>

      {saved && (
        <p className="rounded-2xl bg-skip/10 px-4 py-3 text-sm">
          ✅ Saved: <b>{providerById(saved.provider)?.label}</b> · <span className="font-mono">{maskKey(saved.key)}</span>
        </p>
      )}

      <p className="pt-1 text-[10px] font-bold tracking-[.3em] text-mute uppercase">Which AI?</p>
      <div className="grid grid-cols-2 gap-2">
        {PROVIDERS.map((x) => {
          const on = x.id === provider;
          return (
            <button
              key={x.id}
              onClick={() => setProvider(x.id)}
              aria-pressed={on}
              className={`group flex items-center gap-2 rounded-2xl p-3 text-left text-sm font-bold transition-all duration-300 ${
                on ? 'bg-ink text-white shadow-[0_10px_24px_rgb(11_11_11/0.18)]' : 'bg-white/60 hover:-translate-y-0.5 hover:bg-white'
              }`}
            >
              <span className="text-xl transition-transform duration-300 group-hover:scale-110">{x.emoji}</span>
              {x.label}
              {x.id === 'gemini' && <span className={`ml-auto rounded-full px-2 py-0.5 text-[10px] ${on ? 'bg-skip text-white' : 'bg-skip/15 text-skip'}`}>FREE</span>}
            </button>
          );
        })}
      </div>
      <p className="text-xs leading-relaxed text-mute">{p.note}</p>

      {/* The guide: how to get this AI's key, one step at a time */}
      <ol key={provider} className="space-y-3 rounded-[22px] bg-white/60 p-4">
        {p.steps.map((s, i) => (
          <li key={s} style={{ animationDelay: `${i * 90}ms` }} className="flex animate-[pop_.45s_ease-out_both] items-start gap-3 text-sm">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-indigo text-xs font-black text-white">{i + 1}</span>
            <span className="pt-0.5">
              {s}
              {i === 0 && (
                <a href={p.keyUrl} target="_blank" rel="noreferrer" className="mt-2 block w-fit rounded-full bg-ink px-4 py-2 text-xs font-black text-white transition-transform hover:-translate-y-0.5">
                  Open {p.label} ↗
                </a>
              )}
            </span>
          </li>
        ))}
      </ol>

      <label className="block space-y-1.5">
        <span className="text-[10px] font-bold tracking-[.3em] text-mute uppercase">Your {p.label} API key</span>
        <span className="flex gap-2">
          <input
            className={`${inputClass} font-mono`}
            type={show ? 'text' : 'password'}
            autoComplete="off"
            spellCheck={false}
            placeholder={sameProvider && saved ? `Keep ${maskKey(saved.key)}` : 'Paste your key'}
            value={key}
            onChange={(e) => setKey(e.target.value)}
          />
          <button onClick={() => setShow(!show)} className="shrink-0 rounded-2xl bg-white/60 px-3 text-xs font-bold hover:bg-white" aria-label={show ? 'Hide key' : 'Show key'}>
            {show ? '🙈' : '👁️'}
          </button>
        </span>
        {trimmed !== '' && !keyOk && <span className="text-xs text-must">That doesn&apos;t look like a key. Copy it again without spaces.</span>}
      </label>
      <details className="rounded-2xl bg-white/50 px-4 py-3 text-sm">
        <summary className="cursor-pointer font-bold">More options</summary>
        <label className="mt-3 block space-y-1.5">
          <span className="text-xs text-mute">Model (leave empty for {p.defaultModel})</span>
          <input className={`${inputClass} font-mono`} placeholder={p.defaultModel} value={model} onChange={(e) => setModel(e.target.value)} />
          {!modelOk && <span className="text-xs text-must">Only letters, numbers and . _ : / -</span>}
        </label>
        <label className="mt-3 flex items-start gap-3">
          <input type="checkbox" className="mt-1 size-4 accent-indigo" checked={first} onChange={(e) => setFirst(e.target.checked)} />
          <span>
            <b>Always use my key first</b>
            <span className="block text-xs text-mute">Otherwise your phone&apos;s free reader tries first, and your key only when it can&apos;t.</span>
          </span>
        </label>
      </details>

      <p className="text-xs leading-relaxed text-mute">
        🔒 Your key stays on this phone. When you read a photo or chat, it goes to KYA KARU&apos;s server for that one request and is never saved there. A ChatGPT Plus,
        Gemini or Claude Pro <i>subscription</i> isn&apos;t an API key.
      </p>
    </Sheet>
  );
}
