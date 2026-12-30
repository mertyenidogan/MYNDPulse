import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import Ajv from 'ajv';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { tomlEkle } from '../../src/ai-bagla';
import { App } from '../../src/app';
import { AiKopru, aiSon } from '../../src/mcp';

const arac = JSON.parse(readFileSync('kabuk/windows/araclar.json', 'utf8')) as { instructions: string; tools: { name: string; title: string; description: string; inputSchema: any }[] };
let n = 0; const uyg = async (bos = false) => { const a = new App(); await a.open('mcp' + ++n + Math.random()); if (!bos) { await a.importBim(JSON.parse(readFileSync('ornekler/ornek-konut.mynd-bim.json', 'utf8'))); await a.go(a.project!.id, a.sheet!.id); } return a; };
const metni = (y: { content: any[] }) => y.content.filter((c) => c.type === 'text').map((c) => c.text).join('\n');
beforeEach(() => { const m = new Map<string, string>(); vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }); });

describe('araç listesi', () => {
  it('her araç geçerli şemayla gelir ve sayfada karşılığı vardır', async () => {
    const k = new AiKopru(await uyg(true)), ajv = new Ajv({ strict: false }); expect(arac.instructions).toMatch(/eskizi_oku/);
    for (const t of arac.tools) { expect(t.name).toMatch(/^[a-z_]{1,64}$/); expect(t.title && t.description).toBeTruthy(); expect(() => ajv.compile(t.inputSchema)).not.toThrow(); expect(metni(await k.yanit({ kim: 'claude', name: t.name, arguments: {} }))).not.toMatch(/Bilinmeyen araç/); }
    expect(metni(await k.yanit({ name: 'cizimi_sil' }))).toMatch(/Bilinmeyen araç/);
  });
  it('dizilerin öğe türü yazılıdır (ChatGPT ister)', () => { const gez = (s: any): void => { if (!s || typeof s !== 'object') return; if (s.type === 'array') expect(s.items).toBeTruthy(); Object.values(s).forEach(gez); }; arac.tools.forEach((t) => gez(t.inputSchema)); });
});

describe('köprü', () => {
  it('okur, önerir, özgün çizime dokunmaz', async () => {
    const a = await uyg(), k = new AiKopru(a), once = JSON.stringify(a.els), m = metni(await k.yanit({ kim: 'claude', name: 'eskizi_oku', arguments: { gorsel: false } })), id = a.prop!.id, f = a.els.find((e) => e.k === 'furn')!;
    expect(m).toContain(`“oneri” alanına "${id}"`); expect(m).toContain('koltuk-uclu'); expect(m).not.toMatch(/Ekteki görsel|```json/); expect(m).toContain(f.id.slice(0, 4));
    let acildi: boolean | null = null; k.ekran = { gorsel: async () => new Blob(), goster: (o) => { acildi = o; } }; const ajv = new Ajv({ strict: false }), v = { oneri: id, oneriler: [{ title: 'Açık salon', why: 'Işık', ops: [{ op: 'delete', id: f.id.slice(0, 8) }, { op: 'add', item: 'koltuk-uclu', at: [200, 200] }] }, { title: 'İki', ops: [{ op: 'note', at: [100, 100], text: 'deneme' }] }] };
    expect(ajv.compile(arac.tools.find((t) => t.name === 'oneri_ekle')!.inputSchema)(v)).toBe(true); const y = await k.yanit({ kim: 'chatgpt', name: 'oneri_ekle', arguments: v }); expect(y.isError).toBeUndefined(); expect(metni(y)).toMatch(/^Eklendi: Öneri B “Açık salon”.*Öneri C “İki”/); expect(acildi).toBe(true);
    const l = a.props(a.sheet!.id); expect(l.map((p) => [p.name, p.origin])).toEqual([['A', l[0].origin], ['B', 'chatgpt'], ['C', 'chatgpt']]); expect(a.prop!.name).toBe('B'); expect(a.els.some((e) => e.id === f.id)).toBe(false); await a.go(a.project!.id, a.sheet!.id, id); expect(JSON.stringify(a.els)).toBe(once);
  });
  it('kullanıcı başka projeye geçtiyse öneri okunan paftaya eklenir', async () => {
    const a = await uyg(), k = new AiKopru(a), id = a.prop!.id, s = a.sheet!.id, p2 = a.addProject('Başka', '', null), s2 = a.addSheet(p2, 'Zemin'); await a.go(p2, s2); expect(a.sheet!.id).toBe(s2); const bos = a.props(s2).length;
    expect(metni(await k.yanit({ kim: 'claude', name: 'oneri_ekle', arguments: { oneri: id, oneriler: [{ title: 'x', ops: [{ op: 'note', at: [100, 100], text: 'n' }] }] } }))).toMatch(/Öneri B/); expect(a.sheet!.id).toBe(s); expect(a.props(s2)).toHaveLength(bos);
    const l = metni(await k.yanit({ name: 'projeleri_listele' })); expect(l).toContain('Başka'); expect(l).toContain(id); await k.yanit({ name: 'pafta_ac', arguments: { kimlik: p2 } }); expect(a.project!.id).toBe(p2);
  });
  it('okunamayan öneri hiçbir şey eklemez, ne yapılacağını söyler', async () => {
    const a = await uyg(), k = new AiKopru(a), ekle = async (v: object) => { const y = await k.yanit({ kim: 'claude', name: 'oneri_ekle', arguments: v as any }); expect(y.isError).toBe(true); return metni(y); };
    expect(await ekle({ oneri: a.prop!.id, oneriler: [{ title: 'a', ops: [{ op: 'note', at: [0, 0], text: 'n' }] }, { title: 'bozuk', ops: [{ op: 'add', at: 'orta' }] }] })).toMatch(/Hiçbir öneri eklenmedi.*bozuk/); expect(await ekle({ oneri: 'yok', oneriler: [{ title: 'a', ops: [] }] })).toMatch(/eskizi_oku/); expect(await ekle({ oneri: a.prop!.id, oneriler: [] })).toMatch(/boş/); expect(a.props(a.sheet!.id)).toHaveLength(1);
    expect(metni(await new AiKopru(await uyg(true)).yanit({ name: 'eskizi_oku' }))).toMatch(/açık pafta yok/);
  });
  it('kalem kâğıttayken bekler; istekler sırayla yürür', async () => {
    const a = await uyg(), k = new AiKopru(a), v = (t: string) => ({ kim: 'claude', name: 'oneri_ekle', arguments: { oneri: a.prop!.id, oneriler: [{ title: t, ops: [{ op: 'note', at: [1, 1], text: t }] }] } }); a.kalemde = true; const x = k.yanit(v('bir')), z = k.yanit(v('iki')); await new Promise((r) => setTimeout(r, 250)); expect(a.props(a.sheet!.id)).toHaveLength(1); a.kalemde = false; expect(metni(await x)).toMatch(/Öneri B/); expect(metni(await z)).toMatch(/Öneri C/);
  });
  it('bağlanan program ayarlarda görünür', async () => { const a = await uyg(true); expect(aiSon()).toEqual({}); expect(await new AiKopru(a).yanit({ kim: 'claude' })).toEqual({ content: [] }); expect(aiSon().claude).toBeGreaterThan(1e12); await new AiKopru(a).yanit({ kim: 'baska' }); expect(Object.keys(aiSon())).toEqual(['claude']); });
  it('BIM farkı kimlikleriyle gelir', async () => { const a = await uyg(), y = metni(await new AiKopru(a).yanit({ name: 'bim_farki' })); expect(JSON.parse(y)).toBeTruthy(); });
});

describe('ChatGPT ayar dosyası', () => {
  const EXE = 'C:\\Users\\Ofis Örnek\\AppData\\Local\\Programs\\MYND Eskiz\\MYND Eskiz.exe', BIZ = `[mcp_servers.mynd-eskiz]\ncommand = '${EXE}'\nargs = ['--mcp', 'chatgpt']\n`;
  it('boş ve dolu dosyaya ekler, kalanına dokunmaz', () => { expect(tomlEkle('', EXE)).toBe(BIZ); const d = 'model = "x"\n\n[mcp_servers.node_repl]\ncommand = \'C:\\a b\\node.exe\'\n'; expect(tomlEkle(d, EXE)).toBe(d + '\n' + BIZ); expect(tomlEkle(tomlEkle(d, EXE), EXE)).toBe(d + '\n' + BIZ); });
  it('eski yolu yeniler, kişinin eklediği ayarı korur, kapalıysa açar', () => expect(tomlEkle('[mcp_servers."mynd-eskiz"]\r\ncommand = \'eski.exe\'\r\nargs = [\r\n  "--mcp",\r\n]\r\nenabled = false\r\ntool_timeout_sec = 90\r\n\r\n[mcp_servers.mynd-eskiz.tools.eskizi_oku]\r\napproval_mode = "approve"\r\n[son]\r\na = 1\r\n', EXE)).toBe(`[mcp_servers."mynd-eskiz"]\r\ncommand = '${EXE}'\r\nargs = ['--mcp', 'chatgpt']\r\ntool_timeout_sec = 90\r\n\r\n[mcp_servers.mynd-eskiz.tools.eskizi_oku]\r\napproval_mode = "approve"\r\n[son]\r\na = 1\r\n`));
  it('elle başka biçimde yazılmışsa bozmaz', () => { for (const d of ['mcp_servers = {}\n', 'mcp_servers.mynd-eskiz = { command = "a" }\n', '[mcp_servers]\nmynd-eskiz = { command = "a" }\n', '[mcp_servers]\n"mynd-eskiz".command = "a"\n']) expect(() => tomlEkle(d, EXE)).toThrow(/dokunmadım/); expect(tomlEkle('[mcp_servers]\nx = { command = "a" }\n', EXE)).toContain(BIZ); });
  it('yolda kesme işareti varsa kaçışlı yazar', () => expect(tomlEkle('', "C:\\O'Neil\\a.exe")).toContain('command = "C:\\\\O\'Neil\\\\a.exe"'));
});
