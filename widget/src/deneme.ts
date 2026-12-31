/** Uydurma veriyle çalışan kaynak: Pulse bağlantısı kurulmadan deneme, ekran görüntüsü ve denemeler için. Hiçbir şey dışarı gitmez. */
import { uygula, type Islem } from './islem';
import { dizi, ilerleme, type Ham } from './model';
import { ekle, type Gun } from './tarih';
import { type Hal, type Kaynak } from './kaynak';

export const BEN = { uid: 'deneme', ad: 'Deniz Örnek', adlar: ['Deniz Örnek'], eposta: 'deniz@ornek.example', rol: 'admin' };
export function denemeVerisi(bugun: Gun): Hal['veri'] {
  let n = 0; const g = (text: string, gun: number | null, kisi = BEN.ad, ek: Ham = {}): Ham => ({ id: String(1000 + ++n), text, isCompleted: false, subTasks: [], assignee: kisi, startDate: bugun, deadline: gun === null ? '' : ekle(bugun, gun), ...ek });
  const p = (id: string, projectCode: string, name: string, phase: string, teslim: number, objectives: Ham[], ek: Ham = {}): Ham => ({ id, projectCode, name, phase, deadline: ekle(bugun, teslim), objectives, progress: ilerleme(objectives), ...ek });
  const bitti = (k: number) => Array.from({ length: k }, (_, i) => g(`Biten iş ${i + 1}`, -20 - i, BEN.ad, { isCompleted: true }));
  return {
    projeler: [
      p('p1', '101_SHL', 'Sahil Konutları', 'const-docs', 4, [g('Elektrik projesini sor', -3), g('Kat planlarını yayınla', 0), g('Merdiven kesitini düzelt', 2), g('Uygulama teslim takımı', 4), g('Islak hacim paftası', 1, 'Ece Örnek'), ...bitti(9)], { meetings: [{ id: 'm1', title: 'Yerleşim görüşmesi', startAt: `${bugun}T10:30:00`, durationMins: 60, participantsUsers: [BEN.ad] }] }),
      p('p2', '102_BGE', 'Bağ Evleri', 'schematic', 11, [g('Yerleşim seçeneği 3', 0), g('Mahal listesi', 8), g('Zemin raporunu iste', -1, 'Can Örnek'), g('Peyzaj notları', null), ...bitti(3)]),
      p('p3', '103_ATL', 'Atölye Dönüşümü', 'design-dev', 18, [g('Cephe', 3, 'Ece Örnek', { subTasks: [g('Cephe malzeme paftası', 3), g('Görünüş çizimleri', 5, 'Ece Örnek')] }), g('Teknik tabloyu güncelle', 7), ...bitti(4)], { meetings: [{ id: 'm2', title: 'Ekip değerlendirmesi', startAt: `${bugun}T15:00:00`, durationMins: 45, participants: 'Deniz Örnek, Ece Örnek' }] }),
      p('p4', '104_KTP', 'Kütüphane', 'pre-design', 25, [g('Islak hacim detayları', 4), g('Örnek yapı araştırması', 14, 'Can Örnek'), ...bitti(1)]),
      p('p5', '105_KRM', 'Kreş', 'closeout', 32, [g('Görsel seçimi', 9), ...bitti(8)]),
    ],
    kisisel: { todos: [{ id: '900', text: 'Belediyeye evrak listesi', isCompleted: false, remindAt: '14:30', date: bugun }], notes: '' },
    ayar: null, ekip: [{ name: BEN.ad, email: BEN.eposta, role: 'admin' }, { name: 'Ece Örnek', email: 'ece@ornek.example', role: 'editor' }, { name: 'Can Örnek', email: 'can@ornek.example', role: 'editor' }],
  };
}

export function denemeKaynagi(bugun: Gun, ek: Partial<Hal> = {}): Kaynak {
  let hal: Hal = { durum: 'hazir', ben: BEN, veri: denemeVerisi(bugun), cevrimdisi: false, hata: '', ...ek }, dinleyen: (h: Hal) => void = () => {};
  const degis = (d: Partial<Hal>) => { hal = { ...hal, ...d }; dinleyen(hal); };
  return {
    deneme: true,
    dinle(f) { dinleyen = f; f(hal); },
    async yaz(i: Islem) {
      await new Promise((ok) => setTimeout(ok, 60));
      if ((globalThis as { __yazmaHatasi?: string }).__yazmaHatasi) throw new Error((globalThis as { __yazmaHatasi?: string }).__yazmaHatasi);
      const proje = i.tur === 'ekle' ? i.proje : i.yer.proje, v = hal.veri;
      if (proje === null) { const s = uygula(dizi(v.kisisel?.todos), i); if (!s) throw new Error('Bu görev Pulse’ta artık yok.'); degis({ veri: { ...v, kisisel: { ...v.kisisel, todos: s.liste } } }); return s.ters; }
      const p = v.projeler.find((x) => x.id === proje), s = p && uygula(dizi(p.objectives), i); if (!p || !s) throw new Error('Bu görev Pulse’ta artık yok.');
      degis({ veri: { ...v, projeler: v.projeler.map((x) => (x === p ? { ...x, objectives: s.liste, progress: ilerleme(s.liste) } : x)) } }); return s.ters;
    },
    async giris() { degis({ durum: 'hazir', ben: BEN }); },
    async cikis() { degis({ durum: 'giris', ben: null }); },
  };
}
