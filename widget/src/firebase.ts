/**
 * Pulse'ın Firestore'una bağlanır. Sitedeki kayıt düzeninin aynısını okur ve yazar:
 *   projects/{id}.objectives[] görevler, personal_data/{uid}.todos[] kişisel liste ve .plan ajanda, settings/team ekip, settings/config ayar.
 * Site bir görev değişince bütün objectives dizisini yazar. Widget bunu yapmaz: kaydı Firestore işlemi (transaction)
 * içinde yeniden okur, yalnız ilgili satırı değiştirir; o sırada başkası yazdıysa Firestore işlemi baştan dener.
 */
import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, GoogleAuthProvider, indexedDBLocalPersistence, initializeAuth, onAuthStateChanged, signInWithCredential, signOut } from 'firebase/auth';
import { collection, connectFirestoreEmulator, doc, initializeFirestore, onSnapshot, persistentLocalCache, persistentSingleTabManager, runTransaction } from 'firebase/firestore';
import { ajandali, hamPlan, projesi, uygula, type Islem } from './islem';
import { dizi, ilerleme, yazi, type Ham, type Kisi } from './model';
import { BOS, type Hal, type Kaynak } from './kaynak';

export interface PulseAyar { firebase: Record<string, string>; yoneticiler: string[]; site?: string; emulator?: { auth: string; firestore: string } }
export class YazmaHatasi extends Error {}

export function pulseKaynagi(ayar: PulseAyar): Kaynak {
  const app = initializeApp(ayar.firebase), auth = initializeAuth(app, { persistence: indexedDBLocalPersistence });
  const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentSingleTabManager({ forceOwnership: true }) }) }); // son bilinen durum internetsiz de açılır
  if (ayar.emulator) { connectAuthEmulator(auth, ayar.emulator.auth, { disableWarnings: true }); const [h, p] = ayar.emulator.firestore.split(':'); connectFirestoreEmulator(db, h!, +p!); }
  const yonetici = new Set(ayar.yoneticiler.map((e) => e.toLowerCase()));
  let hal: Hal = { durum: 'aciliyor', ben: null, veri: BOS, cevrimdisi: false, hata: '' }, dinleyen: (h: Hal) => void = () => {}, birak: (() => void)[] = [];
  const degis = (d: Partial<Hal>) => { hal = { ...hal, ...d }; dinleyen(hal); };

  onAuthStateChanged(auth, (u) => {
    birak.forEach((f) => f()); birak = [];
    if (!u) return degis({ durum: 'giris', ben: null, veri: BOS, cevrimdisi: false });
    const temel: Kisi = { uid: u.uid, ad: u.displayName || u.email || 'Kullanıcı', adlar: [u.displayName || u.email || 'Kullanıcı'], eposta: u.email ?? '', rol: 'guest' }, geldi = new Set<string>();
    // Pulse'taki sıra: yönetici listesi, sonra ekip kaydındaki yetki, yoksa misafir
    const kisi = (ekip: unknown[]): Kisi => {
      const m = ekip.find((x) => (typeof x === 'string' ? x : yazi((x as Ham | null)?.email)).toLowerCase() === temel.eposta.toLowerCase()), k = m && typeof m === 'object' ? (m as Ham) : null, ad = yazi(k?.name);
      return { ...temel, rol: yonetici.has(temel.eposta.toLowerCase()) ? 'admin' : m ? yazi(k?.role) || 'editor' : 'guest', adlar: [...new Set([...temel.adlar, ...(ad ? [ad] : [])])] };
    };
    const baglanti = (onbellek: boolean) => { clearTimeout(kopuk); if (!onbellek) degis({ cevrimdisi: false }); else if (!navigator.onLine) degis({ cevrimdisi: true }); else kopuk = setTimeout(() => degis({ cevrimdisi: true }), 7000); }; let kopuk: ReturnType<typeof setTimeout> | undefined; birak.push(() => clearTimeout(kopuk)); // açılışta önce önbellek gelir, bu kopukluk değildir
    const al = (k: string, d: Partial<Hal['veri']>, ek: Partial<Hal> = {}) => { geldi.add(k); const tam = geldi.has('projeler') && geldi.has('ekip'); degis({ ...ek, veri: { ...hal.veri, ...d }, ...(tam ? { durum: 'hazir', hata: '' } : {}) }); };
    const hata = (ne: string) => (e: { code?: string }) => { console.warn(ne, e.code); degis({ hata: e.code === 'permission-denied' ? `Bu hesabın Pulse’taki ${ne} görme yetkisi yok.` : `Pulse’taki ${ne} okunamadı.`, durum: 'hazir' }); };
    degis({ ben: temel, durum: 'aciliyor', veri: BOS, hata: '' });
    const sure = setTimeout(() => { if (hal.durum === 'aciliyor') degis({ hata: 'Pulse’a ulaşılamıyor. İnternet bağlantını denetle; bağlanınca kendiliğinden açılır.' }); }, 12000); birak.push(() => clearTimeout(sure));
    const s = { includeMetadataChanges: true };
    birak.push(
      onSnapshot(collection(db, 'projects'), s, (q) => { if (q.metadata.fromCache && q.empty && navigator.onLine) return; al('projeler', { projeler: q.docs.map((d) => ({ ...d.data(), id: d.id })) }); baglanti(q.metadata.fromCache); }, hata('projeleri')),
      onSnapshot(doc(db, 'settings', 'team'), (d) => { const ekip = (d.data()?.members as unknown[] | undefined) ?? []; al('ekip', { ekip }, { ben: kisi(ekip) }); }, hata('ekip listesini')),
      onSnapshot(doc(db, 'settings', 'config'), (d) => al('ayar', { ayar: d.data() ?? null }), () => {}),
      onSnapshot(doc(db, 'personal_data', u.uid), (d) => al('kisisel', { kisisel: d.data() ?? null }), () => {}),
    );
  });

  async function yaz(i: Islem): Promise<Islem> {
    const ben = hal.ben; if (!ben || ben.rol === 'guest') throw new YazmaHatasi('Bu hesap Pulse’ta yalnız görüntüleyebiliyor.');
    if (!navigator.onLine) throw new YazmaHatasi('İnternet yok, değişiklik kaydedilmedi.');
    const proje = projesi(i);
    try {
      return await runTransaction(db, async (t) => {
        const kr = doc(db, 'personal_data', ben.uid), pr = proje === null ? null : doc(db, 'projects', proje), k = pr ? await t.get(pr) : null, kk = !pr || ajandali(i) ? await t.get(kr) : null;
        if (k && !k.exists()) throw new YazmaHatasi('Bu proje Pulse’tan silinmiş.');
        const s = uygula(dizi(k ? k.data()?.objectives : kk?.data()?.todos), hamPlan(kk?.data()), i); if (!s) throw new YazmaHatasi(i.tur === 'ekle' ? 'Görev eklenemedi: üst görev Pulse’ta artık yok.' : 'Bu görev Pulse’ta artık yok.');
        if (pr && s.liste) t.update(pr, { objectives: s.liste, ...(i.tur === 'tarih' ? {} : { progress: ilerleme(s.liste) }), lastEditedBy: ben.ad, updatedAt: new Date().toISOString() });
        const kis: Ham = { ...(!pr && s.liste ? { todos: s.liste } : {}), ...(s.plan ? { plan: s.plan } : {}) };
        if (Object.keys(kis).length) { if (kk?.exists()) t.set(kr, kis, { mergeFields: Object.keys(kis) }); else t.set(kr, { todos: [], notes: '', ...kis }); } // alanlar bütün yazılır: plandan silinen geri gelmez
        return s.ters;
      });
    } catch (e) {
      if (e instanceof YazmaHatasi) throw e;
      const c = (e as { code?: string }).code; console.warn('yazma', c);
      throw new YazmaHatasi(c === 'permission-denied' ? 'Pulse bu değişikliğe izin vermedi.' : c === 'unavailable' ? 'Pulse’a ulaşılamadı, değişiklik kaydedilmedi.' : 'Değişiklik kaydedilemedi. Yeniden dene.');
    }
  }
  return {
    deneme: false,
    dinle(f) { dinleyen = f; f(hal); },
    yaz,
    async giris(k) { await signInWithCredential(auth, GoogleAuthProvider.credential(k.idToken ?? null, k.accessToken ?? null)); },
    cikis: () => signOut(auth),
  };
}
