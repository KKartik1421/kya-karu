'use client';

/**
 * Shared form and layout pieces for the app, in the ADR 0008 visual language.
 * Motion follows ADR 0012 (attraction first) and turns off with reduced motion.
 */
import Link from 'next/link';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/**
 * Straight back to the KYA KARU homepage from anywhere in the app (ADR 0059). History doesn't
 * stack: AppHistory turns it into a real "back" when the homepage is the page below.
 */
export function HomePill({ className = '' }: { className?: string }) {
  return (
    <Link
      href="/"
      aria-label="KYA KARU homepage"
      className={`group inline-flex items-center gap-1.5 rounded-full bg-ink px-3 py-1.5 text-[11px] font-bold tracking-wider text-white uppercase shadow-[0_6px_16px_rgb(11_11_11/0.16)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_10px_22px_rgb(11_11_11/0.22)] active:scale-95 ${className}`}
    >
      <svg aria-hidden viewBox="0 0 16 16" className="size-3.5 transition-transform duration-300 group-hover:-rotate-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M2.5 7.2 8 2.5l5.5 4.7V13a.8.8 0 0 1-.8.8H9.6V10H6.4v3.8H3.3a.8.8 0 0 1-.8-.8z" />
      </svg>
      Home
    </Link>
  );
}

export function PageHeader({
  eyebrow,
  title,
  back,
  action,
}: {
  eyebrow?: string;
  title: ReactNode;
  back?: string;
  action?: ReactNode;
}) {
  return (
    <header className="flex items-end justify-between gap-3">
      <div className="min-w-0">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <HomePill />
          {back && (
            <Link
              href={back}
              className="group inline-flex items-center gap-1.5 rounded-full bg-white/60 px-3 py-1.5 text-[11px] font-bold tracking-wider text-mute uppercase transition-all duration-300 hover:bg-white hover:text-ink"
            >
              <span className="transition-transform duration-300 group-hover:-translate-x-0.5">←</span> Back
            </Link>
          )}
        </div>
        {eyebrow && <p className="text-[10px] font-bold tracking-[.3em] text-mute uppercase">{eyebrow}</p>}
        <h1 className="mt-1 text-[36px] leading-[.92] font-black uppercase [font-stretch:125%]">{title}</h1>
      </div>
      {action}
    </header>
  );
}

type ButtonVariant = 'ink' | 'accent' | 'ghost' | 'danger' | 'soft';

const BUTTON: Record<ButtonVariant, string> = {
  ink: 'bg-ink text-white hover:bg-black',
  accent: 'bg-indigo text-white hover:brightness-110',
  ghost: 'bg-transparent text-ink hover:bg-ink/5',
  soft: 'bg-white/60 text-ink hover:bg-white',
  danger: 'bg-must/10 text-must hover:bg-must/15',
};

export function Button({
  variant = 'ink',
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 text-[12px] font-bold tracking-wider uppercase transition-all duration-300 active:scale-[.97] disabled:pointer-events-none disabled:opacity-40 ${BUTTON[variant]} ${className}`}
    />
  );
}

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: ReactNode;
  error?: string | null;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-[10px] font-bold tracking-[.22em] text-mute uppercase">
        {label}
      </label>
      {children(id)}
      {error ? <p className="text-xs font-semibold text-must">{error}</p> : hint ? <p className="text-xs text-mute">{hint}</p> : null}
    </div>
  );
}

export const inputClass =
  'h-12 w-full rounded-2xl border border-line bg-white/70 px-4 text-[15px] font-semibold text-ink outline-none transition-all placeholder:font-normal placeholder:text-mute/70 focus:border-indigo focus:bg-white focus:ring-4 focus:ring-indigo/15';

export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  label,
  size = 'md',
}: {
  value: T;
  options: readonly { value: T; label: ReactNode }[];
  onChange: (v: T) => void;
  label: string;
  size?: 'sm' | 'md';
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1 rounded-2xl bg-ink/5 p-1">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={`flex-1 rounded-xl font-bold transition-all duration-300 ${size === 'sm' ? 'h-9 text-[11px]' : 'h-10 text-[12px]'} ${
              on ? 'bg-ink text-white shadow-[0_6px_16px_rgb(11_11_11/0.18)]' : 'text-mute hover:text-ink'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Stepper({
  value,
  onChange,
  min = 0,
  max = 99,
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  label: string;
}) {
  return (
    <div className="flex h-12 items-center justify-between rounded-2xl border border-line bg-white/70 px-1.5" aria-label={label}>
      <button
        type="button"
        aria-label={`Decrease ${label}`}
        onClick={() => onChange(Math.max(min, value - 1))}
        className="grid size-9 place-items-center rounded-xl text-lg font-black transition-all hover:bg-ink/5 active:scale-90 disabled:opacity-30"
        disabled={value <= min}
      >
        −
      </button>
      <span key={value} className="text-lg font-black tabular-nums animate-pop">
        {value}
      </span>
      <button
        type="button"
        aria-label={`Increase ${label}`}
        onClick={() => onChange(Math.min(max, value + 1))}
        className="grid size-9 place-items-center rounded-xl text-lg font-black transition-all hover:bg-ink/5 active:scale-90 disabled:opacity-30"
        disabled={value >= max}
      >
        +
      </button>
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors duration-300 ${checked ? 'bg-indigo' : 'bg-ink/15'}`}
    >
      <span
        className={`absolute top-1 left-1 size-5 rounded-full bg-white shadow transition-transform duration-300 ease-[cubic-bezier(.16,1,.3,1)] ${
          checked ? 'translate-x-5' : ''
        }`}
      />
    </button>
  );
}

/** Bottom sheet: the main editing surface on phones. Slides up; closes on backdrop tap or Escape. */
export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel.current?.focus();
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;
  // Portalled to <body> so no sticky or animated parent can trap it under other content.
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center lg:items-center lg:p-8">
      <button aria-label="Close" onClick={onClose} className="absolute inset-0 bg-ink/40 backdrop-blur-[2px] animate-[fadeIn_.25s_ease-out]" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="relative flex max-h-[88dvh] w-full max-w-md flex-col rounded-t-[32px] bg-bone-2 shadow-[0_-20px_60px_rgb(11_11_11/0.25)] outline-none animate-[sheetUp_.45s_cubic-bezier(.16,1,.3,1)] lg:max-w-lg lg:rounded-[32px] lg:shadow-[0_30px_80px_rgb(11_11_11/0.3)]"
      >
        <div className="mx-auto mt-3 h-1.5 w-10 shrink-0 rounded-full bg-ink/15 lg:hidden" />
        <div className="flex items-center justify-between px-5 pt-3 pb-2">
          <h2 className="text-xl font-black uppercase [font-stretch:125%]">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="grid size-9 place-items-center rounded-full bg-ink/5 text-lg transition-transform hover:rotate-90">
            ×
          </button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto px-5 pt-2 pb-4">{children}</div>
        {footer && <div className="flex gap-2 border-t border-line px-5 pt-3 pb-[max(env(safe-area-inset-bottom),1rem)]">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function Card({ className = '', children, style }: { className?: string; children: ReactNode; style?: React.CSSProperties }) {
  return (
    <div style={style} className={`rounded-[24px] bg-bone-2 p-4 shadow-[0_1px_0_var(--color-line)] ${className}`}>
      {children}
    </div>
  );
}

export function Eyebrow({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <p className={`text-[10px] font-bold tracking-[.3em] text-mute uppercase ${className}`}>{children}</p>;
}

/** Confirm before deleting, in the sheet's footer style. */
export function useConfirm() {
  return (message: string) => window.confirm(message);
}
