/**
 * Doğrudan API bağlantısı. Anahtarı kullanıcı kendi cihazına girer; anahtar yalnızca o
 * cihazda durur, eşitlenmez ve yalnızca ilgili servise gönderilir.
 */
import { YONERGE } from './core/ai';
import { kopruDurum, kopruSor } from './kopru';
import { TEK, yetenek, yayinda } from './platform';
export type Servis = 'claude' | 'chatgpt';
export interface Istek { metin: string; gorsel: Blob; sinyal: AbortSignal; yaz: (toplam: string) => void }
export const CLAUDE_MODEL = 'claude-opus-5-6';
const K = { claude: 'mynd-eskiz-anahtar-claude', chatgpt: 'mynd-eskiz-anahtar-openai' } as const, M = 'mynd-eskiz-openai-model';
const ls = { get: (k: string) => { try { return localStorage.getItem(k) ?? ''; } catch { return ''; } }, set: (k: string, v: string) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch { /* özel sekme */ } } };
export const anahtar = (s: Servis) => ls.get(K[s]);
export const anahtarYaz = (s: Servis, v: string) => ls.set(K[s], v.trim());
export const gptModel = () => ls.get(M);
export const gptModelYaz = (v: string) => ls.set(M, v);

const b64 = async (b: Blob) => { const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };

/** Servise bu cihazdan hangi yolla sorulur: claude.ai sayfası, bu bilgisayardaki köprü ya da API anahtarı. Yoksa null. */
export type Yol = 'yayin' | 'kopru' | 'api';
export async function yolu(s: Servis): Promise<Yol | null> { if (yayinda()) return s === 'claude' && (await yetenek('sample')) ? 'yayin' : null; if ((await kopruDurum()).servis[s]?.giris) return 'kopru'; return anahtar(s) ? 'api' : null; }

export async function sor(s: Servis, yol: Yol, q: Istek): Promise<string> {
  if (yol === 'kopru') return kopruSor(s, q);
  if (yayinda()) { if (s !== 'claude') throw new Error('claude.ai yayınında ChatGPT’ye doğrudan bağlantı yok. Kopyala-yapıştır yolunu kullan.'); return yayindanSor(q); }
  if (!anahtar(s)) throw new Error('Bu cihazda API anahtarı yok. Ayarlar’dan ekle.');
  return s === 'claude' ? claudeSor(q) : gptSor(q);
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
  const c = new Anthropic({ apiKey: anahtar('claude'), dangerouslyAllowBrowser: true });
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

/* ---- OpenAI: Responses API ---- */
const OA = 'https://api.openai.com/v1';
async function oa(yol: string, init: RequestInit = {}): Promise<Response> {
  let r: Response; try { r = await fetch(OA + yol, { ...init, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + anahtar('chatgpt') } }); } catch (e) { if ((e as Error).name === 'AbortError') throw e; throw new Error('OpenAI’a ulaşılamadı. İnternet bağlantısını kontrol et.'); }
  if (r.ok) return r; const j = await r.json().catch(() => null), m = j?.error?.message ?? '';
  throw new Error(r.status === 401 ? 'OpenAI API anahtarı geçersiz.' : r.status === 429 ? 'OpenAI kullanım sınırı ya da bakiye doldu.' : `OpenAI hatası (${r.status}): ${m.slice(0, 200)}`);
}
/** Hesabın kullanabildiği sohbet modelleri, yeniden eskiye */
export async function gptModeller(): Promise<string[]> {
  const j = await (await oa('/models')).json(); const l = (j.data ?? []) as { id: string; created: number }[];
  return l.filter((m) => /^(gpt-|o\d|chatgpt)/.test(m.id) && !/(audio|realtime|transcribe|tts|image|embedding|search|instruct|moderation|codex)/.test(m.id)).sort((a, b) => b.created - a.created).map((m) => m.id);
}
async function gptSor(q: Istek): Promise<string> {
  let model = gptModel(); if (!model) { model = (await gptModeller())[0]; if (!model) throw new Error('OpenAI hesabında uygun model bulunamadı.'); gptModelYaz(model); }
  const r = await oa('/responses', { method: 'POST', signal: q.sinyal, body: JSON.stringify({ model, stream: true, store: false, instructions: YONERGE, input: [{ role: 'user', content: [{ type: 'input_text', text: q.metin }, { type: 'input_image', image_url: 'data:image/png;base64,' + (await b64(q.gorsel)) }] }] }) });
  const rd = r.body!.pipeThrough(new TextDecoderStream()).getReader(); let buf = '', t = '', hata = '', bitti = false;
  for (;;) {
    const { done, value } = await rd.read(); if (done) break; buf += value.replace(/\r\n/g, '\n'); let i: number;
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const d = buf.slice(0, i).split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).join('\n'); buf = buf.slice(i + 2); if (!d || d === '[DONE]') continue;
      let ev: any; try { ev = JSON.parse(d); } catch { continue; }
      if (ev.type === 'response.output_text.delta') { t += ev.delta; q.yaz(t); } else if (ev.type === 'response.completed') bitti = true;
      else if (ev.type === 'response.incomplete') hata = 'Yanıt yarıda kesildi. Daha az öneri iste.'; else if (ev.type === 'response.failed' || ev.type === 'error') hata = ev.response?.error?.message ?? ev.message ?? 'OpenAI yanıtı tamamlayamadı.';
    }
  }
  if (hata) throw new Error(hata); if (!bitti && !t) throw new Error('OpenAI yanıt vermedi.'); if (!bitti) throw new Error('Bağlantı yanıt bitmeden kesildi.'); return t;
}
