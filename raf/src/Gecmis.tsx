import { useEffect, useState } from 'preact/hooks';
import { iste, type Gecmis } from './kabuk';
import { yerAdi } from './oner';
import { Ust } from './parca';
import type { Proje } from './sablon';
import { buyuk, zamanSoz } from './soz';

export function Gecmis_({ simdi, projeler, geri, geriAl }: { simdi: number; projeler: Proje[]; geri: () => void; geriAl: (grup: string, id?: string) => Promise<void> }) {
  const [l, setL] = useState<Gecmis[] | null>(null), [acik, setAcik] = useState(''), [suren, setSuren] = useState(''), oku = () => iste<Gecmis[]>('gecmis').then(setL); useEffect(() => void oku(), []);
  const al = async (grup: string, id?: string) => { setSuren(id ?? grup); await geriAl(grup, id); await oku(); setSuren(''); }, yer = (h: string) => { const d = h.slice(0, h.lastIndexOf('\\')), p = projeler.find((x) => d === x.yol || d.startsWith(x.yol + '\\')); return p ? `${p.ad}, ${yerAdi(p, d)}` : d; };
  return <><Ust geri={geri} ad="Projeler" /><div class="kunye"><h2>Son taşımalar</h2><p>Her taşıma 30 gün geri alınır.</p></div>
    <div class="kay">{l?.length === 0 && <p class="not bos">Raf henüz dosya taşımadı.</p>}{l?.map((g) => { const kalan = g.ogeler.filter((o) => !o.geri); return <div class="tasima" key={g.grup}><button type="button" class="dosya" aria-expanded={acik === g.grup} onClick={() => setAcik(acik === g.grup ? '' : g.grup)}><b>{buyuk(zamanSoz(g.t, simdi))}, {g.ogeler.length} dosya</b><span>{g.ogeler.slice(0, 3).map((o) => o.ad).join(', ')}{g.ogeler.length > 3 ? '…' : ''}</span></button>{kalan.length > 0 ? <button type="button" class="hap" disabled={!!suren} onClick={() => void al(g.grup)}>{suren === g.grup ? 'Alınıyor…' : 'Geri al'}</button> : <span class="not">Geri alındı</span>}
      {acik === g.grup && <ul class="eskiler">{g.ogeler.map((o) => <li key={o.id}><button type="button" onClick={() => void iste('goster', { yol: o.hedef }).catch(() => {})}><b>{o.ad}</b><span>{o.geri ? 'Geri alındı' : yer(o.hedef)}</span></button>{!o.geri && g.ogeler.length > 1 && <button type="button" class="mavi" disabled={!!suren} aria-label={`Geri al: ${o.ad}`} onClick={() => void al(g.grup, o.id)}>Geri al</button>}</li>)}</ul>}</div>; })}</div></>;
}
