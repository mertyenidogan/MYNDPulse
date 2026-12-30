/** Testler için bellekteki sahte Google Drive ve oturum sayfası */
export class SahteDrive {
  f = new Map(); n = 0; istek = 0;
  constructor(kim = { id: '42', eposta: 'ofis@ornek.test', ad: 'Ofis Örnek' }) { this.kim = kim; }
  /** Google giriş sayfası ve Drive. h: bu cihazın hâli; test sırasında değiştirilebilir. h.depo açık Google hesabı, h.cerceve çerçevede yenileme çalışıyor mu, h.omur jetonun ömrü (sn), h.kesik Drive’a ulaşılamıyor */
  async bagla(ctx, h = {}) {
    Object.assign(h, { depo: this, cerceve: true, omur: 3600, izin: true, jeton: new Map(), giris: [], ...h });
    await ctx.route('https://accounts.google.com/**', (r) => {
      const u = new URL(r.request().url()); if (u.pathname === '/generate_204') return r.fulfill({ status: 204 }); const q = u.searchParams, cerceve = r.request().frame().parentFrame() !== null, sessiz = q.get('prompt') === 'none'; h.giris.push({ cerceve, sessiz, ipucu: q.get('login_hint'), donus: q.get('redirect_uri'), kapsam: q.get('scope'), tur: q.get('response_type') });
      const p = new URLSearchParams({ state: q.get('state') }); if (cerceve && !h.cerceve) p.set('error', 'interaction_required'); else if (!h.izin) p.set('error', sessiz ? 'interaction_required' : 'access_denied'); else { const t = `sahte-${h.depo.kim.id}-${h.giris.length}`; h.jeton.set(t, { d: h.depo, son: Date.now() + h.omur * 1000 }); for (const [k, v] of Object.entries({ access_token: t, token_type: 'Bearer', expires_in: h.omur, scope: q.get('scope') })) p.set(k, v); }
      return r.fulfill({ contentType: 'text/html', body: `<script>location.replace(${JSON.stringify(q.get('redirect_uri') + '#' + p)})</script>` });
    });
    await ctx.route('https://www.googleapis.com/**', (r) => { if (h.kesik) return r.abort(); const j = h.jeton.get((r.request().headers().authorization ?? '').slice(7)); return j && j.son > Date.now() ? j.d.yanit(r) : r.fulfill({ status: 401, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{}' }); }); return h;
  }
  ust(x) { return { id: x.id, name: x.name, modifiedTime: x.modifiedTime, createdTime: x.createdTime, ...(x.data ? { md5Checksum: 'm' + x.v, size: String(x.data.length) } : {}) }; }
  async yanit(route) {
    const q = route.request(), u = new URL(q.url()), m = q.method(), J = (j, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(j) }); this.istek++;
    const simdi = () => new Date(Date.now()).toISOString();
    if (u.pathname.endsWith('/about')) return J({ user: { permissionId: this.kim.id, emailAddress: this.kim.eposta, displayName: this.kim.ad } });
    if (m === 'GET' && u.pathname === '/drive/v3/files') {
      const s = u.searchParams.get('q'); let l = [...this.f.values()]; if (/mimeType=/.test(s)) l = l.filter((x) => x.klasor); else { const p = [...s.matchAll(/'([^']+)' in parents/g)].map((x) => x[1]); l = l.filter((x) => !x.klasor && p.includes(x.parent)); const t = /modifiedTime > '([^']+)'/.exec(s)?.[1]; if (t) l = l.filter((x) => x.modifiedTime > t); const n = /name='([^']+)'/.exec(s)?.[1]; if (n) l = l.filter((x) => x.name === n); }
      return J({ files: l.sort((a, b) => a.modifiedTime.localeCompare(b.modifiedTime)).map((x) => this.ust(x)) });
    }
    if (m === 'GET') { const x = this.f.get(decodeURIComponent(u.pathname.split('/').pop())); return x ? route.fulfill({ status: 200, body: x.data }) : J({}, 404); }
    if (m === 'POST' && u.pathname === '/drive/v3/files') { const j = q.postDataJSON(), x = { id: 'k' + ++this.n, name: j.name, klasor: true, createdTime: simdi(), modifiedTime: simdi() }; this.f.set(x.id, x); return J(this.ust(x)); }
    if (m === 'POST') {
      const b = q.postDataBuffer(), sn = Buffer.from('--' + /boundary=(\S+)/.exec(q.headers()['content-type'])[1]), i1 = b.indexOf('\r\n\r\n') + 4, i2 = b.indexOf(sn, i1), meta = JSON.parse(b.subarray(i1, i2 - 2).toString()), i3 = b.indexOf('\r\n\r\n', i2) + 4, i4 = b.indexOf(sn, i3);
      const x = { id: 'f' + ++this.n, name: meta.name, parent: meta.parents[0], data: Buffer.from(b.subarray(i3, i4 - 2)), v: ++this.n, createdTime: simdi(), modifiedTime: simdi() }; this.f.set(x.id, x); return J(this.ust(x));
    }
    if (m === 'PATCH') { const x = this.f.get(u.pathname.split('/').pop()); if (!x) return J({}, 404); x.data = Buffer.from(q.postDataBuffer()); x.v = ++this.n; x.modifiedTime = simdi(); return J(this.ust(x)); }
    return J({}, 405);
  }
}
export const AI_YANIT = (id) => `Salon küçük kalıyor; oturmayı pencereye çevirdim.

\`\`\`json
{"format":"mynd-eskiz-oneri","version":1,"proposals":[
 {"title":"Pencereye dönük salon","why":"Oturma gün ışığına bakıyor.","ops":[{"op":"add","item":"koltuk-ikili","at":[330,60],"angle":180},{"op":"wall","points":[[400,10],[400,150]],"thickness":10},{"op":"delete","id":"${id}"}]},
 {"title":"Açık mutfak","why":"Mutfak ile salon tek mekân.","ops":[{"op":"add","item":"puf","at":[300,200]},{"op":"note","at":[300,250],"text":"Ada buraya gelebilir"}]}]}
\`\`\`
`;
