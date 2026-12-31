import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { grupla } from './ad';
import { iste, type Listeleme } from './kabuk';
import { gun8, yerAdi } from './oner';
import { dosyaMi, Satir, Ust } from './parca';
import { klasorTemizle, type Klasor, type Proje } from './sablon';
import { buyuk, gunSoz, zamanSoz } from './soz';

const ust = (y: string) => y.slice(0, y.lastIndexOf('\\'));
export function ProjeEkrani({ p, simdi, geri, ac, birak }: { p: Proje; simdi: number; geri: () => void; ac: (yol: string) => void; birak: (d: File[], klasor: string, tarih: string | undefined, nereye: string) => void }) {
  // Açılışta yeni dosyası olan klasör, yoksa Avan Proje
  const [bir, setBir] = useState(() => (p.klasorler.slice().sort((a, b) => b.yeni - a.yeni)[0]?.yeni ? p.klasorler.slice().sort((a, b) => b.yeni - a.yeni)[0]! : p.klasorler.find((k) => k.k === 'avan') ?? p.klasorler[0])?.yol ?? '');
  const [yol, setYol] = useState(bir), [onbellek, setOnbellek] = useState<Record<string, Listeleme>>({}), [hata, setHata] = useState(''), [acik, setAcik] = useState(''), [yanAcik, setYanAcik] = useState(false), [suruk, setSuruk] = useState<string | null>(null), say = useRef(0);
  const k = p.klasorler.find((x) => x.yol === bir), kokte = onbellek[bir], burada = onbellek[yol];
  const oku = (y: string) => iste<Listeleme>('listele', { yol: y }).then((l) => { setOnbellek((o) => ({ ...o, [y]: l })); return l; });
  const secimYok = useRef(true);
  useEffect(() => { if (!bir) return; secimYok.current = true; setHata(''); setYol(bir); void oku(bir).then((l) => { if (secimYok.current) setYol(varis(bir, l)); }).catch((e: Error) => setHata(e.message)); return () => { void iste('baktim', { yol: bir }); }; }, [bir]);
  useEffect(() => { setAcik(''); setYanAcik(false); if (yol && yol !== bir) void oku(yol).then(() => setHata('')).catch((e: Error) => setHata(e.message)); }, [yol]);
  // Sunucuda bir şey değişince açık klasör yeniden okunur
  const ilk = useRef(true); useEffect(() => { if (ilk.current) { ilk.current = false; return; } if (bir) void oku(bir).catch(() => {}); if (yol !== bir) void oku(yol).catch(() => {}); }, [p.son, p.yeni, p.klasorler.length]);
  const git = (y: string) => { secimYok.current = false; setYol(y); };
  const sekmeler = kokte ? sekme(kokte) : null, icinde = sekmeler?.find((s) => yol === s.yol || yol.startsWith(s.yol + '\\')), derin = yol !== bir && yol !== icinde?.yol;
  const { gruplar, yan } = useMemo(() => grupla(burada?.dosyalar ?? []), [burada]), altlar = (yol === bir && sekmeler ? [] : burada?.klasorler ?? []).slice().sort((a, b) => (gunSoz(b.ad) ? b.ad : '').localeCompare(gunSoz(a.ad) ? a.ad : '') || a.ad.localeCompare(b.ad, 'tr'));

  /* bırakma: soldaki klasörün üstündeyse oraya, değilse açık duran yere */
  const bugun = gun8(simdi), hedefYol = suruk || yol, hk = p.klasorler.find((x) => x.yol === hedefYol), gunlu = hk?.k === 'alinan', hedefAd = yerAdi(p, hedefYol), gunVar = gunlu && onbellek[hedefYol]?.klasorler.some((x) => x.ad === bugun);
  const ustunde = (y: string) => (e: DragEvent) => { if (!dosyaMi(e)) return; e.preventDefault(); e.stopPropagation(); e.dataTransfer!.dropEffect = 'copy'; if (suruk !== y) setSuruk(y); };
  const birakildi = (e: DragEvent) => { if (!dosyaMi(e)) return; e.preventDefault(); e.stopPropagation(); say.current = 0; setSuruk(null); if (hedefYol) birak([...(e.dataTransfer?.files ?? [])], hedefYol, gunlu ? bugun : undefined, gunlu ? `${hedefAd}, ${bugun}` : hedefAd); };
  const klasor = (x: Klasor) => <li key={x.yol}><button type="button" aria-current={bir === x.yol ? 'true' : undefined} class={suruk === x.yol ? 'hedef' : ''} onDragOver={ustunde(x.yol)} onClick={() => { if (bir === x.yol) git(kokte ? varis(bir, kokte) : bir); else setBir(x.yol); }}><b>{x.ad}</b>{x.yeni > 0 && <span>{x.yeni} yeni</span>}</button></li>;

  return <div class="proj" onDragEnter={(e) => { if (dosyaMi(e)) { say.current++; if (suruk === null) setSuruk(''); } }} onDragLeave={(e) => { if (dosyaMi(e) && --say.current <= 0) { say.current = 0; setSuruk(null); } }} onDragOver={ustunde('')} onDrop={birakildi}>
    <Ust geri={geri} ad="Projeler" />
    <div class="kunye"><i>{p.no}{p.kod && ` ${p.kod}`}</i><h2>{p.ad}</h2><p>{p.son ? `Son dosya ${zamanSoz(p.son, simdi)}` : 'Henüz dosya yok'}{p.yeni > 0 && <>, <b>{p.yeni} yeni</b></>}</p></div>
    <div class="iki">
      <nav aria-label="Proje klasörleri" class="kay"><ul class="klasorler">{p.klasorler.map(klasor)}</ul></nav>
      <section class="kay" aria-label={yerAdi(p, yol)}>
        {sekmeler && <div class="sekmeler" role="group" aria-label={`${k?.ad} içindekiler`}>{(kokte!.dosyalar.length > 0 ? [{ ad: 'Genel', yol: bir, yeni: 0 }] : []).concat(sekmeler).map((s) => <button type="button" key={s.yol} aria-pressed={s.yol === bir ? yol === bir : icinde?.yol === s.yol} onDragOver={ustunde(s.yol)} class={`${suruk === s.yol ? 'hedef' : ''}${s.yeni ? ' var' : ''}`} onClick={() => git(s.yol)}>{klasorTemizle(s.ad)}</button>)}</div>}
        {derin && <button type="button" class="kirinti" onClick={() => git(ust(yol))}><svg aria-hidden="true" viewBox="0 0 16 16" width="13" height="13"><path d="M10 3L5 8l5 5" /></svg>{klasorTemizle(yol.slice(yol.lastIndexOf('\\') + 1))}</button>}
        {altlar.map((x) => <button type="button" key={x.yol} class={`dosya altk${suruk === x.yol ? ' hedef' : ''}`} onDragOver={ustunde(x.yol)} onClick={() => git(x.yol)}><b>{gunSoz(x.ad) ? <>{gunSoz(x.ad)}{klasorTemizle(x.ad.slice(8)) !== '' && x.ad.length > 8 && <em>{x.ad.slice(8).replace(/^[_\- ]+/, '').replace(/_/g, ' ')}</em>}</> : klasorTemizle(x.ad)}</b><span class={x.yeni ? 'yeni' : ''}>{x.yeni ? `${x.yeni} yeni` : 'Klasör'}</span></button>)}
        {gruplar.map((g) => <div key={g.anahtar} class="grup"><Satir ac={() => ac(g.son.yol)} baslik={g.son.ad} sinif={g.yeni ? 'var' : ''}><b>{buyuk(g.baslik)}{g.uzanti && <em>.{g.uzanti}</em>}</b><span class={g.yeni ? 'yeni' : ''}>{g.surum ? `${g.surum}, ${zamanSoz(g.son.zaman, simdi)}` : buyuk(zamanSoz(g.son.zaman, simdi))}</span></Satir>{g.eskiler.length > 0 && <button type="button" class="surum" aria-expanded={acik === g.anahtar} aria-label={`${g.baslik}: ${g.eskiler.length + 1} sürüm`} onClick={() => setAcik(acik === g.anahtar ? '' : g.anahtar)}>{g.eskiler.length + 1} sürüm</button>}{acik === g.anahtar && <ul class="eskiler">{[g.son, ...g.eskiler].map((d) => <li key={d.yol}><button type="button" onClick={() => ac(d.yol)}><b>{d.ad}</b><span>{zamanSoz(d.zaman, simdi)}</span></button></li>)}</ul>}</div>)}
        {yan.length > 0 && <><button type="button" class="daha" aria-expanded={yanAcik} onClick={() => setYanAcik(!yanAcik)}>{yan.length} yedek dosya arkada duruyor</button>{yanAcik && <ul class="eskiler">{yan.map((d) => <li key={d.yol}><button type="button" onClick={() => void iste('goster', { yol: d.yol })}><b>{d.ad}</b><span>{zamanSoz(d.zaman, simdi)}</span></button></li>)}</ul>}</>}
        {hata ? <p class="not bos">{hata}</p> : burada && !gruplar.length && !altlar.length && !yan.length && !(yol === bir && sekmeler) ? <p class="not bos">Bu klasör boş. Dosyayı buraya sürükleyip bırakabilirsin.</p> : burada?.cok && <p class="not bos">Klasörde 3.000’den çok dosya var; kalanı için klasörü aç.</p>}
      </section>
    </div>
    {suruk !== null && hedefYol && <div class="inis" aria-live="polite"><h3>{hedefAd}</h3><p>{gunlu ? (gunVar ? `${bugun} klasörüne koyar` : `${bugun} klasörünü açar, içine koyar`) : 'Bu klasöre koyar'}</p><small>Masadaki dosya taşınır, başka yerdeki kopyalanır. Aynı ad varsa üstüne yazılmaz.</small></div>}
    <footer><span title={yol || p.yol}><bdi>{yol || p.yol}</bdi></span><button type="button" onClick={() => ac(yol || p.yol)}>Klasörü aç</button></footer>
  </div>;
}
/** Az sayıda ve tarihsiz alt klasör sekme olur; çoksa ya da tarih klasörleriyse satır satır listelenir */
function sekme(l: Listeleme) { return l.klasorler.length > 0 && l.klasorler.length <= 9 && !l.klasorler.some((x) => gunSoz(x.ad)) ? l.klasorler : null; }
/** Klasöre girince açılacak yer: yeni dosya nerdeyse orası; kendinde dosya yoksa ilk alt klasör */
function varis(bir: string, l: Listeleme) { const s = sekme(l); return !s || l.dosyalar.some((d) => d.yeni) ? bir : (s.find((x) => x.yeni) ?? (l.dosyalar.length ? undefined : s[0]))?.yol ?? bir; }
