'use client';

/**
 * Bunty's pop-ups (ADR 0022). Screens call `buntySay()`; the BuntyHost in the
 * root layout shows them at the side. The mode decides what gets through:
 * - active: Bunty speaks up on his own
 * - asked:  quiet until the student taps Bunty
 * - off:    quiet
 */
import { useSyncExternalStore } from 'react';
import { buntyPrefs, type Line } from './bunty';
import { readData } from './store';

export interface BuntyAction {
  readonly label: string;
  readonly run: () => void;
}

export interface BuntyMessage extends Line {
  readonly id: number;
  readonly action?: BuntyAction;
  /** Stays until the student closes it (a reminder nobody saw is no reminder). */
  readonly stay?: boolean;
}

let messages: BuntyMessage[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/**
 * Show a pop-up. `asked` is true when the student tapped Bunty themselves, so it
 * shows in "asked" mode too. Light "fine" notes only show in active mode.
 */
export function buntySay(line: Line, options: { action?: BuntyAction; asked?: boolean; stay?: boolean } = {}): void {
  const { mode } = buntyPrefs(readData());
  if (mode === 'off' && !options.asked) return;
  if (mode === 'asked' && !options.asked) return;
  const msg: BuntyMessage = { ...line, id: nextId++, ...(options.action ? { action: options.action } : {}), ...(options.stay ? { stay: true } : {}) };
  // Newest on top; never pile up more than three.
  messages = [msg, ...messages].slice(0, 3);
  emit();
}

export function buntyDismiss(id: number): void {
  messages = messages.filter((m) => m.id !== id);
  emit();
}

/** Everything on screen is out of date (chill mode switched): start clean. */
export function buntyClear(): void {
  messages = [];
  emit();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}
const EMPTY: BuntyMessage[] = [];
export function useBuntyMessages(): BuntyMessage[] {
  return useSyncExternalStore(subscribe, () => messages, () => EMPTY);
}
