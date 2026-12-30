/** Hesap: Google ile giriş, hesap kartı, çıkış. Eşitlemenin durumu da hesap düğmesinin noktasında görünür. */
import { useEffect, useState } from 'preact/hooks';
import { girisOlur, googleClient } from '../sync/google';
import { KABUK } from '../kabuk';
import { yukle, yukleOlur } from '../yukle';
import { Ikon } from './ikon';
import { durumYazi } from './pencereler';
import { Menu, MI, Pencere, useApp, useUi } from './parca';

/** Google'ın kendi renkleriyle G işareti */
const G = () => <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.500c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z" /><path fill="#4285F4" d="M46.980 24.550c0-1.570-.15-3.090-.38-4.550H24v9.020h12.940c-.58 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z" /><path fill="#FBBC05" d="M10.530 28.590c-.48-1.450-.76-2.990-.76-4.590s.27-3.140.76-4.590l-7.980-6.190C.92 16.460 0 20.120 0 24c0 3.880.92 7.540 2.560 10.780l7.970-6.190z" /><path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z" /></svg>;
export function GoogleGir({ ad = 'Google ile giriş yap', ayni = false }: { ad?: string; ayni?: boolean }) {
  const a = useApp(), ui = useUi(), [m, setM] = useState(false);
  // Geri tuşuyla dönülürse sayfa bellekten açılabilir: düğme basılı kalmasın
  useEffect(() => { const f = () => setM(false); addEventListener('pageshow', f); return () => removeEventListener('pageshow', f); }, []);
  if (!googleClient()) return <p class="ipucu">Google girişi bu kurulumda henüz açılmadı; bir kerelik ayarı var. <button type="button" class="baglanti" onClick={() => ui.pen('ayar')}>Ayarı aç</button></p>;
  return <button type="button" class="d google" disabled={m && !KABUK} onClick={() => { setM(true); ui.bag.gir(ayni).then((g) => { if (!g) setM(false); }).catch((e) => { if (e?.name === 'AbortError') return; a.hata(e); setM(false); }); }}><G />{m ? (KABUK ? 'Tarayıcıda devam et…' : 'Google açılıyor…') : ad}</button>;
}
function Resim({ b }: { b: number }) {
  const h = useUi().bag.hesap!, [yok, setYok] = useState(false), harf = (h.ad || h.eposta || '?').trim()[0].toLocaleUpperCase('tr');
  return <span class="hs-resim" style={{ width: b + 'px', height: b + 'px', fontSize: Math.round(b * 0.44) + 'px' }}>{h.foto && !yok ? <img src={h.foto} alt="" width={b} height={b} referrerpolicy="no-referrer" onError={() => setYok(true)} /> : harf}</span>;
}
/** Üst çubukta ve proje listesinde: girilmişse hesabın resmi, girilmemişse giriş */
export function HesapDugme({ yazili }: { yazili?: boolean }) {
  const a = useApp(), ui = useUi(), bag = ui.bag, s = a.syncState, h = bag.hesap, kapali = bag.tur === 'yok', giris = kapali && girisOlur(), [cik, setCik] = useState(false);
  const ad = h ? `${h.ad || h.eposta}: ${durumYazi(a)}` : kapali ? (giris ? 'Giriş yap' : 'Eşitleme kapalı') : `${bag.ad}: ${durumYazi(a)}`, simdi = (k: () => void) => () => { k(); void Promise.resolve(bag.simdi()).catch((e) => a.hata(e)); };
  return <><Menu ad={ad} cls="hesap-menu" dcls={yazili && giris ? 'd hs-gir' : `ib esit-d ${kapali ? 'kapali' : s.hal}${h ? ' hs-d' : ''}`} dugme={h ? <><Resim b={28} /><i /></> : giris ? <><Ikon ad="kisi" b={20} />{yazili && 'Giriş yap'}</> : <><Ikon ad={kapali || s.hal === 'hata' || s.hal === 'izin' || s.hal === 'cevrimdisi' ? 'bulutyok' : 'bulut'} /><i /></>}>{(k) => <>
    {h ? <div class="hs-kim"><Resim b={44} /><div><b>{h.ad || h.eposta}</b>{h.ad && <small>{h.eposta}</small>}</div></div>
      : <div class="hs-bas"><b>{giris ? 'Bütün cihazlarında aynı eskiz' : bag.tur === 'yayin' ? 'claude.ai hesabın' : kapali ? 'Eşitleme kapalı' : bag.ad}</b><p>{giris ? 'Tablet, telefon ve bilgisayarda aynı Google hesabıyla gir; projelerin her birinde görünür.' : bag.tur === 'yayin' ? 'Bu sayfa hesabınla açılan her cihazda kendiliğinden eşitlenir.' : kapali ? 'Çizimler yalnızca bu cihazda duruyor.' : 'Bu klasörü gören bilgisayarlar eşitlenir.'}</p></div>}
    {giris && <div class="hs-ic"><GoogleGir /><small>Girmeden de çizebilirsin. Program Drive’ında yalnızca kendi açtığı dosyaları görür.</small></div>}
    {!kapali && <p class={'hs-durum ' + s.hal}><i />{durumYazi(a)}</p>}
    {h && s.hal === 'izin' && <div class="hs-ic"><GoogleGir ad="Yeniden bağlan" ayni /></div>}
    {!kapali && s.hal !== 'izin' && <MI ikon="esit" ad="Şimdi eşitle" on={simdi(k)} />}
    {!kapali && !h && s.hal === 'izin' && <MI ikon="esit" ad="Yeniden bağlan" on={simdi(k)} />}
    {h && <><MI ikon="kisi" ad="Hesap değiştir" on={() => { k(); void bag.gir().catch((e) => a.hata(e)); }} /><MI ikon="cikis" ad="Çıkış yap" on={() => { k(); setCik(true); }} /></>}
    {yukleOlur() && <MI ikon="yukle" ad="Bu cihaza yükle" on={() => { k(); void yukle().catch((e) => a.hata(e)); }} />}
    <MI ikon="ayar" ad="Ayarlar" on={() => { k(); ui.pen('ayar'); }} /></>}</Menu>{cik && <Cikis kapat={() => setCik(false)} />}</>;
}
function Cikis({ kapat }: { kapat: () => void }) {
  const a = useApp(), bag = useUi().bag, [n, setN] = useState<number | null>(null), [m, setM] = useState(false), hal = a.syncState.hal;
  useEffect(() => { let on = true; void bag.bekleyen().then((x) => on && setN(x)).catch(() => {}); return () => { on = false; }; }, [hal]);
  const git = (sil: boolean) => { setM(true); bag.cikis(sil).catch((e) => { a.hata(e); setM(false); }); };
  return <Pencere ad="Çıkış yap" cls="dar" on={kapat}><p>Çizimlerin {bag.hesap!.eposta} hesabının Google Drive’ında durur. Bu cihazda yeniden girince geri gelir.</p>{!!n && <p class="hata">{n} değişiklik henüz Drive’a gitmedi. Çıkarsan bu cihazda bekler, yeniden girince gider.</p>}
    <div class="hs-cik"><button class="d ana" disabled={m} onClick={() => git(false)}>Çıkış yap</button><button class="d" disabled={m || n !== 0} onClick={() => git(true)}>Çık ve çizimleri bu cihazdan sil</button><p class="ipucu">Ortak kullanılan bir bilgisayardaysan ikincisini seç, ardından tarayıcıda Google hesabından da çık. Drive’daki çizimler silinmez.</p></div></Pencere>;
}
/** Google'a gidilince kaybolacak ya da bu cihazda bekleyecek değişiklik varsa */
export function GidisSor() {
  const a = useApp(), bag = useUi().bag, g = bag.gidis; if (!g) return null;
  return <Pencere ad="Eşitlenmemiş çizim var" cls="dar" on={() => bag.gidisBirak()} alt={<><button class="d" onClick={() => bag.gidisBirak()}>Vazgeç</button><button class="d ana" onClick={() => void bag.gir(g.ayni, true).catch((e) => a.hata(e))}>Yine de Google’a git</button></>}><p>{g.not}</p></Pencere>;
}
/** İlk girişten sonra: cihazda girişsiz çizilmiş proje varsa hesaba eklensin mi */
export function GirissizSor({ git }: { /** eklendikten sonra kalınan çizime döner */ git: () => void }) {
  const a = useApp(), bag = useUi().bag, [m, setM] = useState(false), l = bag.girissiz; if (!l.length || !bag.hesap) return null;
  return <Pencere ad="Bu cihazdaki çizimler" cls="dar" on={() => bag.girissizBirak()} alt={<><button class="d" disabled={m} onClick={() => bag.girissizBirak()}>Burada kalsın</button><button class="d ana" disabled={m} onClick={() => { setM(true); bag.girissizKat().then(() => { git(); a.toast(`${l.length} proje hesabına eklendi.`, 'tamam'); }).catch((e) => { a.hata(e); setM(false); }); }}>{m ? 'Ekleniyor…' : 'Hesabıma ekle'}</button></>}>
    <p>Girmeden önce bu cihazda {l.length === 1 ? 'bir proje' : `${l.length} proje`} çizilmiş: <b>{l.slice(0, 4).join(', ')}{l.length > 4 ? '…' : ''}</b></p><p class="ipucu">Hesabına eklersen bütün cihazlarında görünür. “Burada kalsın” dersen hesaptan çıkınca yine bu cihazda bulursun.</p></Pencere>;
}
