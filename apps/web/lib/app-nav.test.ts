import { describe, expect, it } from 'vitest';
import { navKind, navLevel } from './app-nav';

const ROOTS = ['/attendance', '/money'];

describe('app navigation (ADR 0059)', () => {
  it('knows the three levels', () => {
    expect(navLevel('/', ROOTS)).toBe(0);
    expect(navLevel('/home', ROOTS)).toBe(0);
    expect(navLevel('/attendance', ROOTS)).toBe(1);
    expect(navLevel('/attendance/', ROOTS)).toBe(1);
    expect(navLevel('/attendance/setup/semester', ROOTS)).toBe(2);
    expect(navLevel('/attendancex', ROOTS)).toBe(1);
  });

  it('adds a page going deeper, swaps it going sideways', () => {
    expect(navKind('/', '/attendance', undefined, ROOTS)).toBe('push');
    expect(navKind('/attendance', '/attendance/graph', '/', ROOTS)).toBe('push');
    expect(navKind('/attendance/graph', '/attendance/setup/semester', '/attendance', ROOTS)).toBe('replace');
    expect(navKind('/home', '/me', '/', ROOTS)).toBe('replace');
  });

  it('going up steps back when that page is below, otherwise swaps', () => {
    expect(navKind('/attendance/graph', '/attendance', '/attendance', ROOTS)).toBe('back');
    expect(navKind('/attendance/graph', '/attendance', undefined, ROOTS)).toBe('replace');
    expect(navKind('/attendance', '/', '/', ROOTS)).toBe('back');
    expect(navKind('/attendance', '/', '/home', ROOTS)).toBe('replace');
  });

});
