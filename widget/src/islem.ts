/**
 * Görev değişiklikleri. Her işlem listenin yalnız ilgili satırını değiştirir; aynı işlem hem ekranda hemen gösterilir
 * hem Firestore'da kaydın o anki hâline uygulanır (firebase.ts). Böylece sitede aynı anda yapılan değişiklik ezilmez.
 */
import { dizi, kimlik, planAnahtari, yazi, type Ham, type HamVeri, type Plan, type Yer } from './model';
import type { Gun } from './tarih';

export type Islem =
  | { tur: 'bitir'; yer: Yer; deger: boolean }
  | { tur: 'tarih'; yer: Yer; deger: Gun }
  /** Görevin yalnız benim ajandamdaki günü; projedeki son tarih değişmez */
  | { tur: 'plan'; yer: Yer; deger: Plan | null }
  | { tur: 'sil'; yer: Yer }
  | { tur: 'ekle'; proje: string | null; ust?: string; sira?: number; kayit: Ham; plan?: Plan };
type Planlar = Record<string, Plan>;
/** liste ya da plan değişmediyse null */
export interface Sonuc { liste: Ham[] | null; plan: Planlar | null; ters: Islem }

const bul = (l: Ham[], id: string) => l.findIndex((o, i) => kimlik(o, i) === id);
const koy = (l: Ham[], sira: number | undefined, k: Ham) => { const n = l.slice(); n.splice(sira === undefined ? n.length : Math.min(sira, n.length), 0, k); return n; };
const planYaz = (p: Planlar, k: string, v: Plan | null): Planlar => { const n = { ...p }; if (v) n[k] = v; else delete n[k]; return n; };
/** Pulse, alt görevlerin sorumlularını üst görevde ayrıca tutar (passiveAssignees) */
const pasif = (o: Ham, alt: Ham[]): Ham => { const a = yazi(o.assignee), l = [...new Set(alt.map((s) => yazi(s.assignee)).filter((x) => x && x !== a))]; return { ...o, subTasks: alt, ...(l.length || o.passiveAssignees ? { passiveAssignees: l } : {}) }; };
/** Ajandanın kayıttaki hâli; tanınmayan girdiler de aynen geri yazılır */
export const hamPlan = (kisisel: Ham | null | undefined): Planlar => (kisisel?.plan && typeof kisisel.plan === 'object' ? { ...(kisisel.plan as Planlar) } : {});

export const projesi = (i: Islem) => (i.tur === 'ekle' ? i.proje : i.yer.proje);
/** İşlem ajandaya da dokunuyor mu? Görev değişince proje kaydının yanında kişisel kayıt da okunur */
export const ajandali = (i: Islem) => i.tur === 'plan' || i.tur === 'sil' || (i.tur === 'ekle' && !!i.plan);

/** Görev artık yoksa (başka yerde silinmişse) null döner. liste: projenin görevleri ya da kişisel liste */
export function uygula(liste: Ham[], plan: Planlar, i: Islem): Sonuc | null {
  if (i.tur === 'ekle') {
    const yeri = (l: Ham[]) => kimlik(i.kayit, Math.min(i.sira ?? l.length, l.length)), son = (id: string, l: Ham[]): Sonuc => { const yer: Yer = { proje: i.proje, id, ...(i.ust === undefined ? {} : { ust: i.ust }) }; return { liste: l, plan: i.plan ? planYaz(plan, planAnahtari(yer), i.plan) : null, ters: { tur: 'sil', yer } }; };
    if (i.ust === undefined) return bul(liste, yeri(liste)) >= 0 ? null : son(yeri(liste), koy(liste, i.sira, i.kayit));
    const u = bul(liste, i.ust); if (u < 0) return null;
    const alt = dizi(liste[u]!.subTasks), id = yeri(alt); if (bul(alt, id) >= 0) return null;
    return son(id, liste.map((o, n) => (n === u ? pasif(o, koy(alt, i.sira, i.kayit)) : o)));
  }
  const { yer } = i;
  if (yer.ust === undefined) return satir(liste, plan, i, yer);
  const u = bul(liste, yer.ust); if (u < 0) return null;
  const s = satir(dizi(liste[u]!.subTasks), plan, i, yer); return s && { ...s, liste: s.liste && liste.map((o, n) => (n === u ? (i.tur === 'sil' ? pasif(o, s.liste!) : { ...o, subTasks: s.liste }) : o)) };
}

function satir(l: Ham[], plan: Planlar, i: Exclude<Islem, { tur: 'ekle' }>, yer: Yer): Sonuc | null {
  const n = bul(l, yer.id); if (n < 0) return null;
  const o = l[n]!, k = planAnahtari(yer), p = plan[k], kisisel = yer.proje === null, yeni = (d: Ham) => l.map((x, s) => (s === n ? { ...x, ...d } : x));
  if (i.tur === 'sil') return { liste: l.filter((_, s) => s !== n), plan: p ? planYaz(plan, k, null) : null, ters: { tur: 'ekle', proje: yer.proje, ...(yer.ust === undefined ? {} : { ust: yer.ust }), sira: n, kayit: o, ...(p ? { plan: p } : {}) } };
  if (i.tur === 'bitir') return { liste: yeni({ isCompleted: i.deger, ...(kisisel ? { completedAt: i.deger ? Date.now() : null } : {}) }), plan: null, ters: { tur: 'bitir', yer, deger: !!o.isCompleted } };
  if (i.tur === 'plan' && !kisisel) return { liste: null, plan: planYaz(plan, k, i.deger), ters: { tur: 'plan', yer, deger: p ?? null } };
  if (kisisel) { const g = i.tur === 'plan' ? (i.deger?.d ?? '') : i.deger; return { liste: yeni({ plannedDate: g }), plan: planYaz(plan, k, g ? { d: g, h: p?.h ?? null } : null), ters: { tur: 'tarih', yer, deger: String(o.plannedDate ?? '') } }; } // Ajanda gibi: gün hem işte hem planda durur
  return { liste: yeni({ deadline: i.deger, endDate: i.deger }), plan: null, ters: { tur: 'tarih', yer, deger: String(o.deadline || o.dueDate || o.endDate || '') } }; // Pulse da son tarihi iki alana yazar
}

/** İşlemi eldeki verinin üstüne koyar (ekranda hemen göstermek için). Uygulanamıyorsa null */
export function veriyeUygula(v: HamVeri, i: Islem): { veri: HamVeri; ters: Islem } | null {
  const pr = projesi(i), plan = hamPlan(v.kisisel), kis = (d: Ham) => ({ ...v, kisisel: { ...v.kisisel, ...d } });
  if (pr === null) { const s = uygula(dizi(v.kisisel?.todos), plan, i); return s && { veri: kis({ ...(s.liste ? { todos: s.liste } : {}), ...(s.plan ? { plan: s.plan } : {}) }), ters: s.ters }; }
  const p = v.projeler.find((x) => x.id === pr), s = p && uygula(dizi(p.objectives), plan, i); if (!s) return null;
  return { veri: { ...(s.plan ? kis({ plan: s.plan }) : v), ...(s.liste ? { projeler: v.projeler.map((x) => (x === p ? { ...x, objectives: s.liste } : x)) } : {}) }, ters: s.ters };
}
