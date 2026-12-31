import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
const TUR = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json' };
/** dist klasörünü verir; ek: { 'pulse-ayar.json': '...' } gibi yalnız denemeye özel dosyalar */
export const sun = (kok, ek = {}) => new Promise((ok) => { const s = createServer((q, y) => { const a = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/^[\\/]+/, '') || 'index.html'; try { const g = ek[a] ?? readFileSync(join(kok, a)); y.writeHead(200, { 'content-type': TUR[extname(a)] ?? 'application/octet-stream' }); y.end(g); } catch { y.writeHead(404); y.end(); } }); s.listen(0, '127.0.0.1', () => ok({ adres: `http://127.0.0.1:${s.address().port}/`, kapat: () => s.close() })); });
