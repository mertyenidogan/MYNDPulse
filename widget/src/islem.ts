/**
 * Görev değişiklikleri. Her işlem listenin yalnız ilgili satırını değiştirir; aynı işlem hem ekranda hemen gösterilir
 * hem Firestore'da kaydın o anki hâline uygulanır (firebase.ts). Böylece sitede aynı anda yapılan değişiklik ezilmez.
 */
import { dizi, kimlik, type Ham, type Yer } from './model';
import type { Gun } from './tarih';

export type Islem =
  | { tur: 'bitir'; yer: Yer; deger: boolean }
  | { tur: 'tarih'; yer: Yer; deger: Gun }
  | { tur: 'sil'; yer: Yer }
  | { tur: 'ekle'; proje: string | null; ust?: string; sira?: number; kayit: Ham };
export interface Sonuc { liste: Ham[]; ters: Islem }

const bul = (l: Ham[], id: string) => l.findIndex((o, i) => kimlik(o, i) === id);
const koy = (l: Ham[], sira: number | undefined, k: Ham) => { const n = l.slice(); n.splice(sira === undefined ? n.length : Math.min(sira, n.length), 0, k); return n; };

/** Görev artık yoksa (başka yerde silinmişse) null döner */
export function uygula(liste: Ham[], i: Islem): Sonuc | null {
  if (i.tur === 'ekle') {
    const yeri = (l: Ham[]) => kimlik(i.kayit, Math.min(i.sira ?? l.length, l.length));
    if (i.ust === undefined) return bul(liste, yeri(liste)) >= 0 ? null : { liste: koy(liste, i.sira, i.kayit), ters: { tur: 'sil', yer: { proje: i.proje, id: yeri(liste) } } };
    const u = bul(liste, i.ust); if (u < 0) return null;
    const alt = dizi(liste[u]!.subTasks), id = yeri(alt); if (bul(alt, id) >= 0) return null;
    return { liste: liste.map((o, n) => (n === u ? { ...o, subTasks: koy(alt, i.sira, i.kayit) } : o)), ters: { tur: 'sil', yer: { proje: i.proje, id, ust: i.ust } } };
  }
  const { yer } = i;
  if (yer.ust !== undefined) {
    const u = bul(liste, yer.ust); if (u < 0) return null;
    const s = satir(dizi(liste[u]!.subTasks), i, yer); return s && { liste: liste.map((o, n) => (n === u ? { ...o, subTasks: s.liste } : o)), ters: s.ters };
  }
  return satir(liste, i, yer);
}

function satir(l: Ham[], i: Exclude<Islem, { tur: 'ekle' }>, yer: Yer): Sonuc | null {
  const n = bul(l, yer.id); if (n < 0) return null;
  const o = l[n]!, yeni = (d: Ham) => l.map((x, k) => (k === n ? { ...x, ...d } : x));
  if (i.tur === 'sil') return { liste: l.filter((_, k) => k !== n), ters: { tur: 'ekle', proje: yer.proje, ...(yer.ust === undefined ? {} : { ust: yer.ust }), sira: n, kayit: o } };
  if (i.tur === 'bitir') return { liste: yeni({ isCompleted: i.deger }), ters: { tur: 'bitir', yer, deger: !!o.isCompleted } };
  const eski = String(o.deadline || o.dueDate || o.endDate || '');
  return { liste: yeni({ deadline: i.deger, endDate: i.deger }), ters: { tur: 'tarih', yer, deger: eski } }; // Pulse da son tarihi iki alana yazar
}

export const projesi = (i: Islem) => (i.tur === 'ekle' ? i.proje : i.yer.proje);
