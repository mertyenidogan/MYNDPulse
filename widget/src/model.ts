/** Pulse'ın Firestore kayıtlarını widget'ın gösterdiği sade biçime çevirir. Kaynak kayda dokunmaz. */
import { coz, type Gun } from './tarih';

export type Ham = Record<string, unknown>;
/** Bir görevin Pulse'taki yeri. proje null ise kişisel liste; ust varsa o görevin alt görevi. */
export interface Yer { proje: string | null; id: string; ust?: string }
/** Ajanda kaydı (personal_data.plan): d gün, h saat (15.5 = 15:30) ya da null */
export interface Plan { d: Gun; h: number | null }
/** basla: başlangıç günü. bittigi: Pulse biliyorsa bittiği gün (yalnız kişisel işlerde). gun: listede durduğu gün. planli ise bu gün Ajanda'dan gelir, değilse teslim (son) tarihidir */
export interface Is { anahtar: string; yer: Yer; ad: string; ustAd: string; kisi: string; bitti: boolean; gun: Gun; teslim: Gun; planli: boolean; saat: string; kod: string; altVar: boolean; basla: Gun; bittigi: Gun }
export interface Proje { id: string; ad: string; kod: string; no: string; tamKod: string; asama: string; teslim: Gun; ilerleme: number; acikIs: number }
export interface Toplanti { id: string; proje: string; kod: string; ad: string; gun: Gun; saat: string; bitis: number; benim: boolean }
/** adlar: görevlerde bu kişi için kullanılabilen adlar (Google adı ve Pulse ekip listesindeki ad) */
export interface Kisi { uid: string; ad: string; adlar: string[]; eposta: string; rol: string }
export interface HamVeri { projeler: Ham[]; kisisel: Ham | null; ayar: Ham | null; ekip: unknown[] }
export interface Gorunum { projeler: Proje[]; isler: Is[]; toplantilar: Toplanti[]; ekip: string[] }

/** Pulse'ın kendi listesi (ayarda değiştirilmişse oradan gelir) */
export const ASAMALAR: Record<string, string> = { 'pre-design': 'Ön Tasarım', schematic: 'Şematik Tasarım', 'design-dev': 'Tasarım Geliştirme', 'const-docs': 'Uygulama Projesi', bidding: 'İhale', 'const-admin': 'Saha Kontrol', closeout: 'Teslim' };

export const dizi = (v: unknown): Ham[] => (Array.isArray(v) ? v.filter((x): x is Ham => !!x && typeof x === 'object') : []);
export const yazi = (v: unknown) => (v == null ? '' : String(v).trim());
/** Kimliği olmayan eski kayıt sırası ve metniyle bulunur; Pulse'ta kimlikler sayı ya da metin olabilir */
export const kimlik = (o: Ham, sira: number) => yazi(o.id) || `~${sira}~${yazi(o.text ?? o.title)}`;
export const kucuk = (s: string) => s.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');
const sonTarih = (o: Ham) => { for (const k of ['deadline', 'dueDate', 'endDate']) { const c = coz(o[k]); if (c.gun) return c; } return { gun: '', saat: '' }; };
const iki = (n: number) => String(n).padStart(2, '0');
const saatYaz = (h: number) => { const dk = Math.round(h * 60); return `${iki(Math.floor(dk / 60) % 24)}:${iki(dk % 60)}`; };

/** Pulse'ın Kişisel Alan'daki anahtarı: kişisel iş d|id, görev t|proje|görev, alt görev t|proje|üst|alt */
export const planAnahtari = (y: Yer) => (y.proje === null ? `d|${y.id}` : `t|${y.proje}|${y.ust === undefined ? '' : y.ust + '|'}${y.id}`);
export const planlar = (kisisel: Ham | null | undefined): Record<string, Plan> => {
  const p = kisisel?.plan, s: Record<string, Plan> = {}; if (!p || typeof p !== 'object') return s;
  for (const [k, v] of Object.entries(p as Record<string, Ham | null>)) { const d = coz(v?.d).gun; if (d) s[k] = { d, h: typeof v!.h === 'number' ? v!.h : null }; } return s;
};

/** '101_SHL' → SHL; yalnız numara ya da ad varsa ondan kısa bir kod çıkar */
export function kodBul(p: Ham): { kod: string; no: string; tam: string } {
  const tam = yazi(p.projectCode), no = /\d{2,4}/.exec(tam)?.[0] ?? '', h = tam.split(/[^\p{L}\d]+/u).find((x) => /^\p{L}[\p{L}\d]{1,5}$/u.test(x) && x.toLocaleUpperCase('tr') !== 'MYND');
  if (h) return { kod: h.toLocaleUpperCase('tr'), no, tam };
  const ad = (yazi(p.name) || yazi(p.title)).split(/[^\p{L}\d]+/u).filter((x) => /^\p{L}/u.test(x)), b = ad.length > 2 ? ad.slice(0, 3).map((x) => x[0]).join('') : (ad[0] ?? '').slice(0, 3);
  return { kod: (b || no || '?').toLocaleUpperCase('tr'), no, tam };
}

/** Pulse'taki calculateWeightedProgress ile aynı hesap: alt görevi olanın payı alt görevlerinden gelir */
export function ilerleme(gorevler: Ham[]): number {
  if (!gorevler.length) return 0;
  const pay = 100 / gorevler.length;
  let t = 0;
  for (const o of gorevler) { const a = dizi(o.subTasks); t += a.length ? (a.filter((s) => s.isCompleted).length / a.length) * pay : o.isCompleted ? pay : 0; }
  return Math.min(100, Math.round(t));
}

function benimMi(m: Ham, p: Ham, ben: Kisi): boolean {
  const uid: unknown[] = [], ad: string[] = [];
  for (const k of ['participantsUids', 'assignedUids', 'attendeesUids']) if (Array.isArray(m[k])) uid.push(...(m[k] as unknown[]));
  if (Array.isArray(m.participantsUsers)) for (const u of m.participantsUsers as unknown[]) { if (typeof u === 'string') { uid.push(u); ad.push(u); } else if (u && typeof u === 'object') { uid.push((u as Ham).uid); ad.push(yazi((u as Ham).name)); } }
  for (const k of ['participants', 'participantsOther']) if (typeof m[k] === 'string') ad.push(m[k] as string);
  const hepsi = ad.join(' ').toLocaleLowerCase('tr');
  return uid.some((x) => x && String(x) === ben.uid) || ben.adlar.some((b) => hepsi.includes(b.toLocaleLowerCase('tr')) || p.responsible === b || p.owner === b);
}

/** Pulse'taki "Bugün" gibi: bugüne planlanan iş bugün görünür. İleriye planlanan, teslimi daha erken değilse planlandığı günde durur. */
const planGunu = (p: Plan | undefined, teslim: Gun, bugun: Gun): Gun => (p && (p.d === bugun || !teslim || (p.d > bugun && p.d <= teslim)) ? p.d : teslim);

export function gorunum(v: HamVeri, ben: Kisi, bugun: Gun): Gorunum {
  const plan = planlar(v.kisisel);
  const asamalar = { ...ASAMALAR }; for (const a of dizi(v.ayar?.phases)) if (yazi(a.id)) asamalar[yazi(a.id)] = yazi(a.label) || yazi(a.id);
  const isler: Is[] = [], projeler: Proje[] = [], toplantilar: Toplanti[] = [], ekip = new Set<string>();
  for (const u of v.ekip) { const n = typeof u === 'string' ? u : yazi((u as Ham | null)?.name) || yazi((u as Ham | null)?.email); if (n) ekip.add(n); }
  const isYap = (o: Ham, i: number, proje: string | null, kod: string, ust?: { id: string; ad: string; kisi: string }): Is => {
    const id = kimlik(o, i), yer: Yer = ust ? { proje, id, ust: ust.id } : { proje, id }, s = proje === null ? { gun: '', saat: '' } : sonTarih(o), p = plan[planAnahtari(yer)];
    const gun = proje === null ? (o.plannedDate === undefined || o.plannedDate === null ? bugun : coz(o.plannedDate).gun) : planGunu(p, s.gun, bugun), planli = proje === null || (!!p && gun === p.d && gun !== s.gun);
    const hat = /^(\d{1,2}):(\d{2})/.exec(yazi(o.remindAt)), saat = hat ? `${hat[1]!.padStart(2, '0')}:${hat[2]}` : p && p.d === gun && p.h !== null ? saatYaz(p.h) : gun === s.gun ? s.saat : '';
    return { anahtar: [proje ?? '', ust?.id ?? '', id].join('/'), yer, ad: yazi(o.text ?? o.title) || 'Adsız görev', ustAd: ust?.ad ?? '', kisi: yazi(o.assignee ?? o.assignedTo), bitti: !!o.isCompleted, gun, teslim: s.gun, planli, saat, kod, altVar: dizi(o.subTasks).length > 0, basla: coz(o.startDate).gun, bittigi: o.isCompleted ? coz(o.completedAt).gun : '' };
  };
  for (const p of v.projeler) {
    if (p.isFinished === true) continue; // Pulse'taki "Proje Tamamlandı" (arşiv)
    const id = yazi(p.id), k = kodBul(p), gorevler = dizi(p.objectives); let acik = 0;
    gorevler.forEach((o, i) => {
      if (o.isMeetingTask) return; // toplantının görev kopyası; toplantı olarak zaten görünür
      const x = isYap(o, i, id, k.kod); isler.push(x); if (!x.bitti) acik++;
      dizi(o.subTasks).forEach((s, j) => isler.push(isYap(s, j, id, k.kod, { id: x.yer.id, ad: x.ad, kisi: x.kisi })));
    });
    projeler.push({ id, ad: yazi(p.name) || yazi(p.title) || 'Adsız proje', kod: k.kod, no: k.no, tamKod: k.tam, asama: asamalar[yazi(p.phase)] ?? yazi(p.phase), teslim: coz(p.deadline ?? p.deliveryDate ?? p.dueDate).gun, ilerleme: typeof p.progress === 'number' ? Math.max(0, Math.min(100, Math.round(p.progress))) : ilerleme(gorevler), acikIs: acik });
    dizi(p.meetings).forEach((m, i) => {
      const s = coz(m.startAt ?? m.start ?? m.date); if (!s.gun) return;
      const bas = +new Date(`${s.gun}T${s.saat || '00:00'}`), son = m.endAt ? +new Date(String(m.endAt)) : NaN;
      toplantilar.push({ id: `${id}/${kimlik(m, i)}`, proje: id, kod: k.kod, ad: yazi(m.title ?? m.subject ?? m.name) || 'Toplantı', gun: s.gun, saat: s.saat, bitis: isNaN(son) ? bas + (Number(m.durationMins) || 60) * 6e4 : son, benim: benimMi(m, p, ben) });
    });
  }
  dizi(v.kisisel?.todos).forEach((t, i) => isler.push({ ...isYap(t, i, null, ''), kisi: ben.ad }));
  projeler.sort((a, b) => (a.teslim || '9').localeCompare(b.teslim || '9') || a.ad.localeCompare(b.ad, 'tr'));
  toplantilar.sort((a, b) => (a.gun + a.saat).localeCompare(b.gun + b.saat));
  return { projeler, isler, toplantilar, ekip: [...ekip] };
}

/** "Benim işlerim": Pulse'taki Kişisel Alan ile aynı kural (ad, e-posta, e-postanın başı ya da hesap kimliği; harf büyüklüğü sayılmaz) */
export const benimIsim = (i: Is, ben: Kisi) => { if (i.yer.proje === null) return true; const k = i.kisi.toLowerCase(), e = ben.eposta.toLowerCase(); return !!k && (ben.adlar.some((a) => a.toLowerCase() === k) || (!!e && (k === e || k === e.split('@')[0])) || k === ben.uid.toLowerCase()); };
/** Pulse'ta görevi yönetici dışında yalnız atandığı kişi tamamlayabilir */
export const bitirebilir = (i: Is, ben: Kisi) => ben.rol !== 'guest' && (ben.rol === 'admin' || benimIsim(i, ben));
/** Tarih ve silme: Pulse'ta ekip üyeleri hepsini değiştirebilir; serbest çalışana burada yalnız kendi işi açılır */
export const degistirebilir = (i: Is, ben: Kisi) => ben.rol !== 'guest' && (ben.rol !== 'freelancer' || benimIsim(i, ben));
