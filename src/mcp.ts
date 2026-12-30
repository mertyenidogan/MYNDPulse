/**
 * Claude ve ChatGPT'nin bilgisayar programları Eskiz'i buradan görür. Onlarla konuşan (MCP) taraf kabuktadır: kabuk/windows/Mcp.cs.
 * Oradan gelen her araç çağrısı tek tek ve sırayla burada yanıtlanır. Hiçbir araç çizimi değiştirmez ya da silmez; öneriler kopya olarak eklenir.
 */
import type { App } from './app';
import { AI_FORMAT, aiText, aracBicimi, parseAi } from './core/ai';
import type { Project, Prop, Sheet } from './core/types';
import { b64 } from './kabuk';

export type Kim = 'claude' | 'chatgpt';
export const KIM: Record<Kim, string> = { claude: 'Claude', chatgpt: 'ChatGPT' };
type Parca = { type: 'text'; text: string } | { type: 'image'; data: string; mimeType: string };
/** kabuktan gelen: { kim, name, arguments }. name yoksa yalnız “bağlandım” haberidir */
interface Istek { kim?: string; name?: string; arguments?: Record<string, unknown> }
/** Arayüzün verdikleri; Ana açılınca gelir */
export interface Ekran { gorsel(): Promise<Blob>; /** çizim ekranını öne alır; öneri eklendiyse panelini açar */ goster(oneri: boolean): void }

const YER = 'mynd-eskiz-ai-son', EK = 'mynd-eskiz-ai-eklenen', MB = 900_000;
/** Programların en son ne zaman bağlandığı */
export const aiSon = (): Partial<Record<Kim, number>> => { try { return JSON.parse(localStorage.getItem(YER) ?? '{}'); } catch { return {}; } };

/** Aynı istek bir daha gelirse (yanıt yolda kaybolmuş, program zaman aşımına uğramış) öneri ikinci kez eklenmesin: son eklenenler, sayfa yenilense de */
interface Eklenen { k: string; t: number; id: string[]; y: string }
const eklenenler = (): Eklenen[] => { try { return (JSON.parse(localStorage.getItem(EK) ?? '[]') as Eklenen[]).filter((e) => Date.now() - e.t < 600_000); } catch { return []; } }, iz = (s: string) => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return `${s.length}-${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}`; };

/** Görseli yapay zekânın okuyacağı boya indirir: uzun kenar 2000. Claude 1 MB'tan uzun yanıtı almaz; metin ne kadar uzunsa görsele o kadar az yer kalır */
export async function kucult(b: Blob, en = MB): Promise<{ data: string; mimeType: string }> {
  const g = await createImageBitmap(b); let k = Math.min(1, 2000 / Math.max(g.width, g.height)), t = 'image/png', s = k === 1 ? await b64(b) : '';
  for (let i = 0; !s || s.length > en; i++) { if (i === 1) t = 'image/jpeg'; else if (i > 1) k *= 0.8; const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(g.width * k)); c.height = Math.max(1, Math.round(g.height * k)); const x = c.getContext('2d')!; x.imageSmoothingQuality = 'high'; x.drawImage(g, 0, 0, c.width, c.height); const o = await new Promise<Blob | null>((ok) => c.toBlob(ok, t, 0.88)); if (!o) throw new Error('Görsel hazırlanamadı.'); s = await b64(o); if (i > 12) break; }
  g.close(); return { data: s, mimeType: t };
}

export class AiKopru {
  ekran: Ekran | null = null; private sira: Promise<unknown> = Promise.resolve(); /** eski revizyonu okunan öneriler: kimlikleri ve yerleri güncel değildir */ private eskiden = new Set<string>();
  constructor(private app: App) {}
  /** Yanıt her zaman MCP araç sonucudur; hata da öyle döner ki yapay zekâ ne yapacağını bilsin */
  yanit(istek: Istek): Promise<{ content: Parca[]; isError?: true }> {
    const kim: Kim | null = istek.kim === 'claude' || istek.kim === 'chatgpt' ? istek.kim : null, ilk = !!kim && !aiSon()[kim]; if (kim) localStorage.setItem(YER, JSON.stringify({ ...aiSon(), [kim]: Date.now() }));
    if (!istek.name) { if (kim) { if (ilk) this.app.toast(`${KIM[kim]} bağlandı. Artık açık eskizi görebilir.`, 'tamam'); this.app.changed(); } return Promise.resolve({ content: [] }); }
    const s = this.sira.then(async () => { try { return { content: await this.yap(istek.name!, istek.arguments ?? {}, kim) }; } catch (e) { return { content: [{ type: 'text' as const, text: (e as Error).message }], isError: true as const }; } }); this.sira = s; return s;
  }
  /** Kalem kâğıttayken ekranda bir şey değişmesin */
  private async bosta() { for (let i = 0; i < 200 && (this.app.kalemde || this.app.mesgul); i++) await new Promise((r) => setTimeout(r, 100)); if (this.app.kalemde) throw new Error('Kullanıcı şu an çiziyor. Biraz sonra yeniden dene.'); }
  private async yap(ad: string, v: Record<string, unknown>, kim: Kim | null): Promise<Parca[]> {
    const a = this.app, adi = kim ? KIM[kim] : 'Yapay zekâ', yaz = (text: string): Parca[] => [{ type: 'text', text }], yok = 'Ekranda açık pafta yok. projeleri_listele ile bak, pafta_ac ile aç; hiç proje yoksa kullanıcıdan bir proje açmasını iste.';
    switch (ad) {
      case 'projeleri_listele': {
        const L: string[] = []; if (a.prop) L.push(`Ekranda açık: ${a.project!.name} › ${a.sheet!.name} › Öneri ${a.prop.name} (kimlik ${a.prop.id})`, ''); const l = a.allProjects(); if (!l.length) return yaz('MYND Eskiz’de henüz proje yok. Kullanıcı bir proje açmalı ya da plan içe aktarmalı.');
        for (const p of l.slice(0, 80)) { L.push(`${p.name}${p.code ? ` (${p.code})` : ''} · kimlik ${p.id}`); for (const s of a.sheets(p.id)) L.push(`  - pafta ${s.name} · kimlik ${s.id} · ${a.props(s.id).map((q) => `Öneri ${q.name}${q.title ? ` “${q.title}”` : ''} (${q.id})`).join(', ')}`); } if (l.length > 80) L.push(`… ve ${l.length - 80} eski proje daha`); return yaz(L.join('\n'));
      }
      case 'pafta_ac': {
        const id = String(v.kimlik ?? '').trim(), r = a.rec<Project | Sheet | Prop>(id); if (!r || !['project', 'sheet', 'prop'].includes(r.k)) throw new Error('Bu kimlikte proje, pafta ya da öneri yok. projeleri_listele ile güncel kimlikleri al.'); await this.bosta();
        const s = r.k === 'prop' ? a.rec<Sheet>(r.sheet) : r.k === 'sheet' ? r : undefined; await a.go(r.k === 'project' ? r.id : s?.project, s?.id, r.k === 'prop' ? r.id : undefined); this.ekran?.goster(false); if (!a.prop) throw new Error('Pafta açılamadı.');
        return yaz(`Açıldı: ${a.project!.name} › ${a.sheet!.name} › Öneri ${a.prop.name}`);
      }
      case 'eskizi_oku': {
        await this.bosta(); if (!a.prop) throw new Error(yok); if (a.viewRev) this.eskiden.add(a.prop.id); else this.eskiden.delete(a.prop.id); const m = (a.viewRev ? 'DİKKAT: Ekranda eski bir revizyon açık; aşağıdaki onu anlatır. Öneri ekleyeceksen kullanıcıdan güncel hâle dönmesini iste ve yeniden oku.\n\n' : '') + aiText({ ...a.meta(), istek: '', adet: 1 }, a.base, a.plan(), a.yuzeyOzeti(), aracBicimi(a.prop.id)), g = v.gorsel === false || !this.ekran ? null : await kucult(await this.ekran.gorsel(), Math.max(250_000, MB - m.length * 1.2)); a.toast(`${adi} eskize baktı.`);
        return [{ type: 'text', text: g ? m : m.replace('Ekteki görsel bu paftanın çizili hâlidir. ', '') }, ...(g ? [{ type: 'image' as const, ...g }] : [])];
      }
      case 'oneri_ekle': {
        const id = String(v.oneri ?? '').trim(); if (!id) throw new Error('“oneri” boş. eskizi_oku ile eskizi oku ve onun verdiği öneri kimliğini yaz.'); const hedef = a.rec<Prop>(id); if (!hedef || hedef.k !== 'prop') throw new Error('Bu öneri artık yok. eskizi_oku ile güncel eskizi ve öneri kimliğini al.'); if (this.eskiden.has(id)) throw new Error('Okuduğun, önerinin eski bir revizyonuydu. Kullanıcıdan güncel hâle dönmesini iste, eskizi_oku ile yeniden oku, sonra öner.');
        let l = v.oneriler; if (typeof l === 'string') try { l = JSON.parse(l); } catch { /* aşağıda söylenir */ } if (!Array.isArray(l) || !l.length) throw new Error('“oneriler” boş. Her biri title, why ve ops içeren bir dizi ver.');
        const ayni = iz(id + JSON.stringify(l)), once1 = eklenenler().find((e) => e.k === ayni && e.id.every((x) => a.rec(x)?.k === 'prop')); if (once1) return yaz('Bu öneriler az önce eklenmişti, ikinci kez eklenmedi. ' + once1.y);
        const p = parseAi(JSON.stringify({ format: AI_FORMAT, version: 1, proposals: l })), bos = p.filter((q) => !q.ops.length); if (bos.length) throw new Error(`Hiçbir öneri eklenmedi. ${bos.map((q) => `“${q.title}”: ${q.bad.slice(0, 5).join('; ') || 'işlem yok'}`).join(' · ')}`);
        await this.bosta(); if (a.prop?.id !== hedef.id || a.viewRev) { const s = a.rec<Sheet>(hedef.sheet); if (!s) throw new Error('Önerinin paftası silinmiş.'); await a.go(s.project, s.id, hedef.id, a.sheet?.id === s.id); if (a.viewRev) await a.openRev(null); } if (a.prop?.id !== hedef.id) throw new Error('Öneri açılamadı.');
        const once = new Set(a.props(hedef.sheet).map((q) => q.id)), uyari = (await a.addAi(p, kim ?? 'ai')) ?? [], yeni = a.props(hedef.sheet).filter((q) => !once.has(q.id)); if (!yeni.length) throw new Error('Öneri eklenemedi.'); this.ekran?.goster(true);
        const son = [`Eklendi: ${yeni.map((q) => `Öneri ${q.name} “${q.title}” (${q.id})`).join(', ')}. Kullanıcının ekranında açık; Öneri ${hedef.name} olduğu gibi duruyor.`, ...(uyari.length ? ['Uyarılar:', ...uyari.slice(0, 30).map((u) => '- ' + u)] : [])].join('\n'); localStorage.setItem(EK, JSON.stringify([...eklenenler().slice(-9), { k: ayni, t: Date.now(), id: yeni.map((q) => q.id), y: son } satisfies Eklenen])); return yaz(son);
      }
      case 'bim_farki': { await this.bosta(); if (!a.prop) throw new Error(yok); if (!a.base) throw new Error('Bu paftanın altında MYND BIM modeli yok; fark çıkarılamaz.'); a.toast(`${adi} BIM farkına baktı.`); return yaz(a.exportDelta()); }
      default: throw new Error(`Bilinmeyen araç: ${ad}`);
    }
  }
}
