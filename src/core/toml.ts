/** config.toml metnini değiştirmeden bölmek için: her satırın (tablo başlığı ya da anahtar = değer) yerini ve adını verir. Okuyamadığında hata verir. */
export interface TomlParca { tur: 'tablo' | 'dizi' | 'deger'; yol: string[]; /** değerin ait olduğu tablo */ tablo: string[]; bas: number; son: number; deger: string }
export function tomlBol(m: string): TomlParca[] {
  const L: TomlParca[] = []; let i = 0, tablo: string[] = []; const boz = (): never => { throw new Error('TOML okunamadı'); }, bosluk = () => { while (m[i] === ' ' || m[i] === '\t') i++; }, satirSonu = () => { while (i < m.length && m[i] !== '\n') i++; };
  const dize = () => { const q = m[i], uc = m.startsWith(q + q + q, i), k = uc ? q + q + q : q; i += k.length; for (;;) { if (i >= m.length || !uc && m[i] === '\n') boz(); if (q === '"' && m[i] === '\\') { i += 2; continue; } if (m.startsWith(k, i)) { i += k.length; if (uc) while (m[i] === q) i++; return; } i++; } };
  const ad = (): string => { bosluk(); if (m[i] === '"' || m[i] === "'") { const b = i; dize(); const s = m.slice(b, i); return s[0] === "'" ? s.slice(1, -1) : JSON.parse(s); } const r = /^[A-Za-z0-9_-]+/.exec(m.slice(i, i + 200)); if (!r) return boz(); i += r[0].length; return r[0]; }, yol = () => { const y = [ad()]; for (bosluk(); m[i] === '.'; bosluk()) { i++; y.push(ad()); } return y; }, bitti = () => { bosluk(); if (m[i] === '#') satirSonu(); if (m[i] === '\r') i++; if (i < m.length && m[i] !== '\n') boz(); i++; };
  while (i < m.length) {
    const bas = i; bosluk(); if (m[i] === '\ufeff') i++; if (m[i] === '#' || m[i] === '\r' || m[i] === '\n' || i >= m.length) { satirSonu(); i++; continue; }
    if (m[i] === '[') { const d = m[i + 1] === '['; i += d ? 2 : 1; const y = yol(); if (!m.startsWith(d ? ']]' : ']', i)) boz(); i += d ? 2 : 1; bitti(); tablo = y; L.push({ tur: d ? 'dizi' : 'tablo', yol: y, tablo: y, bas, son: Math.min(i, m.length), deger: '' }); continue; }
    const y = yol(); if (m[i] !== '=') boz(); i++; const v = i; let n = 0, son = i; for (; i < m.length; ) { const c = m[i]; if (c === '"' || c === "'") { dize(); son = i; continue; } if (c === '#') { satirSonu(); continue; } if (c === '\n') { if (!n) break; } else if (c === '[' || c === '{') n++; else if (c === ']' || c === '}') { if (--n < 0) boz(); } i++; if (!/\s/.test(c)) son = i; } if (n) boz(); i++;
    const deger = m.slice(v, son).trim(); if (!deger) boz(); L.push({ tur: 'deger', yol: y, tablo, bas, son: Math.min(i, m.length), deger });
  }
  return L;
}
