import { describe, expect, it } from 'vitest';
import manifest from '../app/manifest';
import { GET as workerScript } from '../app/sw.js/route';
import { SHARE_TARGETS, guessKind } from './shared-file';

describe('Share to KYA KARU (ADR 0034)', () => {
  it('guesses what a shared file is from its name and text', () => {
    expect(guessKind('IMG-20261219-WA0007.jpg', null)).toBe('timetable');
    expect(guessKind('CSE 3rd sem time table.pdf', null)).toBe('timetable');
    expect(guessKind('End Sem Date Sheet Dec 2025.pdf', null)).toBe('exams');
    expect(guessKind('', 'Mid sem exams from 12 Feb')).toBe('exams');
    expect(guessKind('Academic Calendar 2026-27.pdf', null)).toBe('calendar');
    expect(guessKind('', '15 Jan: Makar Sankranti holiday')).toBe('calendar');
  });

  it('sends each kind to the screen that reads it', () => {
    expect(Object.values(SHARE_TARGETS).every((u) => u.endsWith('?shared=1'))).toBe(true);
  });

  it('puts KYA KARU in the Android share menu for photos and files', () => {
    const t = manifest().share_target!;
    expect(t.action).toBe('/share-target');
    expect(t.method).toBe('POST');
    expect(t.enctype).toBe('multipart/form-data');
    const files = Array.isArray(t.params.files) ? t.params.files : [t.params.files!];
    expect(files[0]!.accept).toEqual(expect.arrayContaining(['image/*', 'application/pdf', '.xlsx', '.docx', '.csv']));
  });

  it('the service worker script is valid JavaScript and catches shares', async () => {
    const text = await workerScript().text();
    expect(() => new Function(text)).not.toThrow();
    expect(text).toContain("url.pathname === '/share-target'");
  });
});
