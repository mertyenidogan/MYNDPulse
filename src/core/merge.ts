import type { Clock, Rec } from './types';

const A = 'abcdefghijklmnopqrstuvwxyz0123456789';
export function rid(n = 12): string {
  const b = crypto.getRandomValues(new Uint8Array(n));
  let s = '';
  for (const v of b) s += A[v % 36];
  return s;
}

/** Saat karşılaştırması: önce sayaç, eşitse yazan oturumun kimliği. Her cihazda aynı sonucu verir. */
export function cmpClock(a: Clock, b: Clock): number {
  return a[0] - b[0] || (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0);
}

/** Bozuk ya da başka bir programın yazdığı kayıt içeri alınmaz. */
export function isRec(r: unknown): r is Rec {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return false;
  const o = r as Record<string, unknown>;
  const c = o.c;
  return typeof o.id === 'string' && o.id.length > 0 && o.id.length <= 80
    && typeof o.k === 'string'
    && Array.isArray(c) && Number.isSafeInteger(c[0]) && (c[0] as number) >= 0 && (c[0] as number) < 1e12
    && typeof c[1] === 'string';
}

export type RecMap = Map<string, Rec>;

/** Kayıtları birleştirir, gerçekten değişenleri döndürür. Sıra ve tekrar sonucu değiştirmez. */
export function mergeInto(map: RecMap, recs: Iterable<Rec>): Rec[] {
  const out: Rec[] = [];
  for (const r of recs) {
    const cur = map.get(r.id);
    if (!cur || cmpClock(r.c, cur.c) > 0) { map.set(r.id, r); out.push(r); }
  }
  return out;
}

export class LamportClock {
  constructor(public now: number, readonly actor: string) {}
  tick(): Clock { return [++this.now, this.actor]; }
  see(c: Clock) { if (c[0] > this.now) this.now = c[0]; }
}

/** İki cihaz çevrimdışıyken aynı numarayı verirse ikincisi R03b olur; numaralar sonradan kaymaz. */
export function revLabels(revs: { id: string; no: number; c: Clock }[]): Map<string, string> {
  const by = new Map<number, { id: string; c: Clock }[]>();
  for (const r of revs) by.set(r.no, [...(by.get(r.no) ?? []), r]);
  const out = new Map<string, string>();
  for (const [no, list] of by) {
    list.sort((a, b) => cmpClock(a.c, b.c));
    list.forEach((r, i) => out.set(r.id, 'R' + String(no).padStart(2, '0') + (i ? String.fromCharCode(97 + i) : '')));
  }
  return out;
}

export function nextLetter(used: string[]): string {
  for (let i = 0; ; i++) {
    let n = i, s = '';
    do { s = String.fromCharCode(65 + (n % 26)) + s; n = Math.floor(n / 26) - 1; } while (n >= 0);
    if (!used.includes(s)) return s;
  }
}
