/**
 * Doğrudan API bağlantısı. Anahtarı kullanıcı kendi cihazına girer; anahtar yalnızca o
 * cihazda durur, eşitlenmez ve yalnızca ilgili servise gönderilir.
 */
import { YONERGE } from './core/ai';
import { kopruDurum, kopruSor } from './kopru';
import { TEK, yetenek, yayinda } from './platform';
export interface Istek { metin: string; gorsel: Blob; sinyal: AbortSignal; yaz: (toplam: string) => void }
export const CLAUDE_MODEL = 'claude-opus-5-6';
const K = 'mynd-eskiz-anahtar-claude';
const ls = { get: (k: string) => { try { return localStorage.getItem(k) ?? ''; } catch { return ''; } }, set: (k: string, v: string) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch { /* özel sekme */ } } };
export const anahtar = () => ls.get(K);
export const anahtarYaz = (v: string) => ls.set(K, v.trim());
/* ChatGPT kaldırıldı: eski sürümde girilmiş anahtar cihazda durmaz */ for (const k of ['mynd-eskiz-anahtar-openai', 'mynd-eskiz-openai-model']) ls.set(k, '');

const b64 = async (b: Blob) => { const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };

/** Claude’a bu cihazdan hangi yolla sorulur: claude.ai sayfası, bu bilgisayardaki köprü ya da API anahtarı. Yoksa null. */
export type Yol = 'yayin' | 'kopru' | 'api';
export async function yolu(): Promise<Yol | null> { if (yayinda()) return (await yetenek('sample')) ? 'yayin' : null; if ((await kopruDurum()).servis.claude?.giris) return 'kopru'; return anahtar() ? 'api' : null; }

export async function sor(yol: Yol, q: Istek): Promise<string> {
  if (yol === 'kopru') return kopruSor(q);
  if (yayinda()) return yayindanSor(q);
  if (!anahtar()) throw new Error('Bu cihazda API anahtarı yok. Ayarlar’dan ekle.');
  return claudeSor(q);
}

async function yayindanSor(q: Istek): Promise<string> {
  const sample = await yetenek('sample'); if (!sample) throw new Error('Claude bu görünümde kullanılamıyor.');
  const gorsel = (await sample.limits?.().catch(() => null))?.images;
  try { const r = await sample(YONERGE + '\n\n' + q.metin, { ...(gorsel ? { images: [q.gorsel] } : {}), modelTier: 'complex', cache: false, signal: q.sinyal, onText: (d: any) => q.yaz(d.text) }); if (r.truncated) throw new Error('Yanıt yarıda kesildi. Daha az öneri iste.'); return r.text; }
  catch (e: any) {
    const m: Record<string, string> = { not_granted: 'Claude’u kullanma izni verilmedi.', sampling_disabled: 'Bu hesapta sayfadan Claude’a soru sormak kapalı.', rate_limited: 'Kullanım sınırına gelindi; biraz sonra yeniden dene.', refused: 'Claude bu isteği yanıtlamadı.', image_rejected: 'Görsel kabul edilmedi.', prompt_too_large: 'Eskiz bu yol için çok büyük. Paftayı küçült ya da kopyala-yapıştır kullan.', upstream_error: 'Claude’a ulaşılamadı; yeniden dene.' };
    if (e?.code === 'cancelled') throw new DOMException('Durduruldu', 'AbortError'); throw new Error(m[e?.code] ?? e?.message ?? String(e));
  }
}

async function claudeSor(q: Istek): Promise<string> {
  if (TEK) throw new Error('Bu sürümde yok.');
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  const c = new Anthropic({ apiKey: anahtar(), dangerouslyAllowBrowser: true });
  try {
    let t = ''; const s = c.beta.messages.stream({
      model: CLAUDE_MODEL, max_tokens: 64_000, output_config: { effort: 'high' }, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default', system: YONERGE,
      messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/png', data: await b64(q.gorsel) } }, { type: 'text', text: q.metin }] }],
    }, { signal: q.sinyal });
    s.on('text', (d: string) => { t += d; q.yaz(t); });
    const r = await s.finalMessage();
    if (r.stop_reason === 'refusal') throw new Error('Claude bu isteği yanıtlamadı.'); if (r.stop_reason === 'max_tokens') throw new Error('Yanıt yarıda kesildi. Daha az öneri iste.');
    return r.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
  } catch (e) {
    if (e instanceof Anthropic.APIUserAbortError) throw new DOMException('Durduruldu', 'AbortError');
    if (e instanceof Anthropic.AuthenticationError) throw new Error('Claude API anahtarı geçersiz.');
    if (e instanceof Anthropic.RateLimitError) throw new Error('Claude kullanım sınırına gelindi; biraz sonra yeniden dene.');
    if (e instanceof Anthropic.APIConnectionError) throw new Error('Claude’a ulaşılamadı. İnternet bağlantısını kontrol et.');
    if (e instanceof Anthropic.APIError) throw new Error(`Claude hatası (${e.status ?? '?'}): ${e.message}`);
    throw e;
  }
}
