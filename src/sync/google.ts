/**
 * Google oturumu. Girişte sayfa Google'a gider, `oturum.html` üzerinden döner; açılır pencere kullanılmaz, çünkü tablette
 * ve kurulu uygulamada sık engellenir. Google'ın verdiği jeton bir saat geçerlidir. Süresi dolmadan görünmeyen bir çerçevede
 * yenilenir; tarayıcı çerçevede Google çerezini vermiyorsa sayfa açılışta bir kez gidip gelir; o da olmazsa bir dokunuş ister.
 */
import { silLocal } from '../core/local';
import { rid } from '../core/merge';
import { TEK } from '../platform';
import { IzinHatasi } from './engine';

const KAPSAM = 'https://www.googleapis.com/auth/drive.file', SAYFA = 'https://accounts.google.com/o/oauth2/v2/auth';
const A = { cid: 'mynd-eskiz-google-client', tok: 'mynd-eskiz-google-oturum', bek: 'mynd-eskiz-google-bekleyen', cer: 'mynd-eskiz-google-cerceve', def: 'mynd-eskiz-hesaplar', don: 'mynd-eskiz-donus', sil: 'mynd-eskiz-silinecek' };
const oku = (k: string) => { try { return localStorage.getItem(k) ?? ''; } catch { return ''; } }, yaz = (k: string, v: string) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch { /* özel sekme */ } };
const coz = <T>(k: string): T | null => { try { return JSON.parse(oku(k)) as T; } catch { return null; } };

const HAZIR = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) || '';
/** Kimlik programla birlikte geldiyse cihazda sorulmaz */
export const clientHazir = () => !!HAZIR;
export const googleClient = () => HAZIR || oku(A.cid);
export const googleClientYaz = (v: string) => yaz(A.cid, v.trim());
/** Google girişi yalnızca yayınlanmış programda olur: claude.ai sayfası ve tek dosyalık kopya Google'a gidip dönemez */
export const girisOlur = () => !TEK && /^https?:$/.test(location.protocol);
export const donusAdresi = () => new URL('oturum.html', document.baseURI).href;

/* ---- cihazdaki hesaplar ---- */
export interface Hesap { id: string; eposta: string; ad: string; foto: string }
interface Defter { aktif: string | null; l: Hesap[] }
const defter = (): Defter => { const d = coz<Defter>(A.def); return Array.isArray(d?.l) ? d! : { aktif: null, l: [] }; };
export const aktifHesap = (): Hesap | null => { const d = defter(); return d.l.find((h) => h.id === d.aktif) ?? null; };
/** Her hesabın çizimleri ayrı veritabanındadır: aynı cihazda iki kişi girerse birininki öbürünün Drive’ına gitmez */
export const GIRISSIZ = 'mynd-eskiz', depoAdi = (h: Hesap | null) => (h ? `${GIRISSIZ}-h-${h.id}` : GIRISSIZ);
export function hesapAc(h: Hesap) { const d = defter(); yaz(A.def, JSON.stringify({ aktif: h.id, l: [h, ...d.l.filter((x) => x.id !== h.id)] })); }
export function hesapKapat(unut?: string) { yaz(A.def, JSON.stringify({ aktif: null, l: defter().l.filter((x) => x.id !== unut) })); yaz(A.tok, ''); }
/** Sayfa `id` hesabının deposuyla açıkken etkin hesap değişirse bir kez haber verir: başka sekmede, açılış sırasında ya da sayfa geri tuşuyla bellekten dönünce */
export function hesapDegisince(id: string | undefined, f: () => void) { let oldu = false; const bak = () => { if (!oldu && aktifHesap()?.id !== id) { oldu = true; f(); } }; addEventListener('storage', (e) => { if (e.key === A.def || e.key === null) bak(); }); addEventListener('pageshow', (e) => { if (e.persisted) bak(); }); bak(); }
/** Çıkarken silinmesi istenen depo, sayfa yeniden açılırken silinir: o sırada onu açık tutan kimse kalmamıştır. Silinemezse bir sonraki açılışta yine denenir. */
export const silinecek = (depo: string) => yaz(A.sil, depo);
export async function kalaniSil(acilacak: string): Promise<boolean> { const d = oku(A.sil); if (!d) return true; if (d !== acilacak) try { await silLocal(d); } catch { return false; } yaz(A.sil, ''); return true; }

/* ---- Google'a gidiş ve dönüş ---- */
interface Jeton { v: string; son: number }
type Donen = { n: string; j?: Jeton; hata?: string };
const adres = (n: string, eposta: string, sessiz: boolean) => { const u = new URL(SAYFA); for (const [k, v] of Object.entries({ client_id: googleClient(), redirect_uri: donusAdresi(), response_type: 'token', scope: KAPSAM, state: n, ...(eposta ? { login_hint: eposta } : {}), ...(sessiz ? { prompt: 'none' } : eposta ? {} : { prompt: 'select_account' }) })) u.searchParams.set(k, v); return u.href; };
function ayikla(h: string): Donen {
  const q = new URLSearchParams(h), n = q.get('state') ?? '', v = q.get('access_token'), hata = q.get('error');
  if (hata || !v) return { n, hata: hata || 'bos' }; if (!(q.get('scope') ?? '').split(' ').includes(KAPSAM)) return { n, hata: 'kapsam' };
  return { n, j: { v, son: Date.now() + (Number(q.get('expires_in')) || 3600) * 1000 } };
}
/** Sayfadan ayrılır. Eposta verilirse hesap sorulmadan o hesapla girilir. */
export function googleaGit(eposta = '', sessiz = false) { const n = rid(24), u = adres(n, eposta, sessiz); yaz(A.bek, JSON.stringify({ n, sessiz, at: Date.now() })); if (!oku(A.bek).includes(n)) throw new Error('Tarayıcı bu sitenin veri saklamasını engelliyor; Google girişi için iznini aç.'); if (sessiz) location.replace(u); else location.assign(u); }

/** Aynı isteği sayfadan ayrılmadan, görünmeyen çerçevede yapar */
function cercevede(eposta: string): Promise<Donen> {
  return new Promise((ok) => {
    const n = rid(24), f = document.createElement('iframe'); f.hidden = true; f.title = 'Google oturumu'; f.src = adres(n, eposta, true);
    const bit = (d: Donen) => { clearTimeout(t); removeEventListener('message', al); f.remove(); ok(d); }, t = setTimeout(() => bit({ n, hata: 'sure' }), 9000);
    const al = (e: MessageEvent) => { if (e.source !== f.contentWindow || e.origin !== location.origin || e.data?.mynd !== 'oturum') return; const d = ayikla(String(e.data.h)); bit(d.n === n ? d : { n, hata: 'state' }); };
    addEventListener('message', al); document.body.append(f);
  });
}
/** Sayfayı Google'a göndermeden önce: internet yoksa kişi tarayıcının hata sayfasında kalmasın */
async function ulasilir(ms = 2500) { if (navigator.onLine === false) return false; const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { await fetch('https://accounts.google.com/generate_204', { mode: 'no-cors', cache: 'no-store', credentials: 'omit', signal: c.signal }); return true; } catch { return false; } finally { clearTimeout(t); } }

async function kimlik(v: string): Promise<Hesap> {
  const r = await fetch('https://www.googleapis.com/drive/v3/about?fields=user(permissionId,emailAddress,displayName,photoLink)', { headers: { Authorization: 'Bearer ' + v } });
  if (!r.ok) throw new Error(r.status === 403 ? 'Google Cloud projesinde Drive API açık değil.' : `Google Drive ${r.status} hatası`); const u = (await r.json()).user;
  if (!u?.permissionId) throw new Error('Google hesap bilgisini vermedi.'); return { id: String(u.permissionId), eposta: u.emailAddress ?? '', ad: u.displayName ?? '', foto: u.photoLink ?? '' };
}
const SOZ: Record<string, string> = { access_denied: 'Google girişi tamamlanmadı: izin verilmedi.', kapsam: 'Drive kutusu işaretlenmedi. Yeniden girip Drive iznini aç.', bos: 'Google girişi tamamlanmadı.', state: 'Giriş süresi doldu. Yeniden dene.' };
const DOKUN = 'Google oturumunu yenilemek için dokun.';

/** Jetonu tutar, süresi dolmadan yeniler. Jeton hesabın kimliğiyle saklanır; başka hesabınki kullanılmaz. */
export class Google {
  constructor(readonly h: Hesap) {}
  private get t() { const j = coz<Jeton & { id: string }>(A.tok); return j?.v && j.id === this.h.id && j.son > Date.now() + 30_000 ? j : null; }
  get gecerli() { return !!this.t; }
  static yaz(h: Hesap, j: Jeton) { yaz(A.tok, JSON.stringify({ ...j, id: h.id })); }
  /** eski: Drive'ın geri çevirdiği jeton */
  token = async (eski?: string): Promise<string> => {
    let t = this.t; if (t && t.v === eski) { yaz(A.tok, ''); t = null; } if (!t) { await this.yenile(); t = this.t; if (!t) throw new IzinHatasi(DOKUN); }
    else if (t.son - Date.now() < 600_000) void this.yenile().catch(() => {}); return t.v;
  };
  private is: Promise<void> | null = null; private olmadi = 0;
  yenile(simdi = false): Promise<void> { return (this.is ??= this.yap(simdi).finally(() => (this.is = null))); }
  private async yap(simdi: boolean) {
    if (!googleClient()) throw new IzinHatasi('Google istemci kimliği eksik. Ayarlar’dan gir.'); if (navigator.onLine === false) throw new Error('İnternet bağlantısı yok.');
    if (!simdi && Date.now() - this.olmadi < (oku(A.cer) ? 600_000 : 60_000)) throw new IzinHatasi(DOKUN); const d = await cercevede(this.h.eposta);
    if (!d.j) { if (d.hata === 'sure' && !(await ulasilir())) throw new Error('Google’a ulaşılamadı.'); if (!oku(A.cer)) yaz(A.cer, 'yok'); this.olmadi = Date.now(); throw new IzinHatasi(DOKUN); }
    if ((await kimlik(d.j.v)).id !== this.h.id) { this.olmadi = Date.now(); throw new IzinHatasi('Google başka bir hesapla yanıt verdi. Yeniden gir.'); }
    yaz(A.cer, ''); this.olmadi = 0; Google.yaz(this.h, d.j);
  }
}

/**
 * Veritabanı açılmadan önce: Google'dan dönüldüyse girişi bitirir, oturum bittiyse ve çerçeve çalışmıyorsa sayfayı gönderip getirir.
 * kal: sayfada bekleyen iş var (paylaşılan dosya), ayrılma. cer: '' bilinmiyor ya da çerçeve çalışıyor, 'yok' çerçeve çalışmıyor, 'dokun' gidip gelmek de olmadı.
 */
export async function oturumBaslat(kal = false): Promise<{ hata?: string; yeni?: boolean; onceki?: Hesap | null }> {
  if (!girisOlur()) return {};
  let h = ''; try { h = sessionStorage.getItem(A.don) ?? ''; sessionStorage.removeItem(A.don); } catch { /* özel sekme */ }
  const b = coz<{ n: string; sessiz: boolean; at: number }>(A.bek), eski = aktifHesap();
  if (h) {
    const d = ayikla(h); yaz(A.bek, b?.sessiz ? JSON.stringify({ ...b, n: '' }) : '');
    if (!b?.n || d.n !== b.n || Date.now() - b.at > 1_800_000) return { hata: SOZ.state }; if (!d.j) { if (b.sessiz) { yaz(A.cer, 'dokun'); return {}; } return { hata: SOZ[d.hata!] ?? `Google girişi tamamlanmadı: ${d.hata}` }; }
    try { const k = await kimlik(d.j.v); if (b.sessiz && k.id !== eski?.id) { yaz(A.cer, 'dokun'); return {}; } if (oku(A.cer) === 'dokun') yaz(A.cer, 'yok'); Google.yaz(k, d.j); hesapAc(k); return { yeni: !b.sessiz && k.id !== eski?.id, onceki: eski }; } catch (e) { return b.sessiz ? {} : { hata: 'Google girişi tamamlanmadı. ' + (e as Error).message }; }
  }
  // Az önce denenip olmadıysa yeniden gidilmez: sayfa gidip gelmeye takılmasın
  if (!kal && eski && googleClient() && !new Google(eski).gecerli && oku(A.cer) === 'yok' && !(b?.sessiz && Date.now() - b.at < 600_000) && (await ulasilir())) { googleaGit(eski.eposta, true); return new Promise(() => {}); }
  return {};
}
