import { describe, expect, it } from 'vitest';
import { adCoz, duz, grupla, kokBul, parcala, tarihBul, type Dosya } from '../../src/ad';
import { klasorTemizle, klasorleriEsle, projeOku } from '../../src/sablon';
import { oner, projeBul, type MasaOge, type Oneri } from '../../src/oner';
import { denemeBenzer, denemeProjeleri } from '../../src/veri';

const simdi = +new Date('2027-01-11T14:00'), P = denemeProjeleri(simdi).map(projeOku), oge = (ad: string, tur: MasaOge['tur'] = 'dosya'): MasaOge => ({ ad, yol: 'C:\\Masa\\' + ad, tur, boy: 1, zaman: simdi });
const kisa = (o: Oneri) => (o.tur === 'proje' ? `${o.proje.kod} | ${o.hedef.ad}` : o.tur === 'soru' ? `? ${o.adaylar.map((p) => p.kod).join(',')}` : 'arşiv');
const d = (ad: string, zaman = 0): Dosya => ({ ad, yol: ad, boy: 1, zaman });

describe('adlar', () => {
  it('Türkçe harf ve ayraç farkını yok sayar', () => { expect(duz('ŞİŞLİ Işık_Ğ-1')).toBe('sisliisikg1'); expect(parcala('107Ada_ZeminKat')).toEqual(['107', 'ada', 'zemin', 'kat']); });
  it('tarihi her biçimde bulur, olmayanı uydurmaz', () => {
    for (const [a, b] of [['Plan_20270111.dwg', '20270111'], ['2027.01.11-Teslim', '20270111'], ['2027-1-9_x', '20270109'], ['Notlar 11.01.2027', '20270111'], ['x_11012027', '20270111'], ['20262026', ''], ['9999-99', ''], ['1234567890', '']] as const) expect(tarihBul(a)?.gun ?? '', a).toBe(b);
  });
  it('sürümü ve başlığı ayırır', () => {
    const c = (s: string) => { const a = adCoz(s); return [a.baslik, a.surumYazi, a.gun]; };
    expect(c('201_SHL_A_M_20270111_Pencere125_v21.dwg')).toEqual(['Pencere125', 'v21', '20270111']); expect(c('Sahil_107Ada_Rev08_Leke_Plani.dxf')).toEqual(['Sahil 107Ada Leke Plani', 'Rev08', '']);
    expect(c('2027.01.07-4821 ADA ALAN TESLİMİ_R06.pdf')).toEqual(['4821 ADA ALAN TESLİMİ', 'R06', '20270107']); expect(c('201_SHL_A_M_20270117-2.dwg')).toEqual(['201_SHL_A_M', '', '20270117']);
    expect(c('Kapı.dxf')).toEqual(['Kapı', '', '']); expect(c('Kitap (1).xlsx')[0]).toBe('Kitap'); expect(c('644-85_V07_1_cetvel.xlsx')).toEqual(['644-85 cetvel', 'v7.1', '']);
  });
  it('ölçü, ada numarası ve sözcük içindeki v sürüm sanılmaz', () => { expect(adCoz('Pencere125.dwg').surum).toBe(-1); expect(adCoz('Raf3 detayı.dwg').surum).toBe(-1); expect(adCoz('Duvar 20.dwg').surum).toBe(-1); });
  it('aynı işin sürümleri tek satırda, en yenisi önde; yedekler ayrı', () => {
    const g = grupla([d('A_M_20270110-1.dwg', 5), d('A_M_20270110.dwg', 9), d('A_M_20270112.dwg', 1), d('A_M_20270112.bak', 1), d('Plan_v9.dwg', 50), d('Plan_v10.dwg', 40), d('Plan_v10.pdf', 40), d('~$Notlar.docx'), d('Plan.dwl2'), d('Model.0003.rvt')]);
    expect(g.gruplar.map((x) => [x.baslik, x.uzanti, x.son.ad, x.eskiler.length])).toEqual([['Plan', 'dwg', 'Plan_v10.dwg', 1], ['Plan', 'pdf', 'Plan_v10.pdf', 0], ['A M', 'dwg', 'A_M_20270112.dwg', 2]]); expect(g.yan).toHaveLength(4);
    expect(g.gruplar[2]!.eskiler.map((x) => x.ad)).toEqual(['A_M_20270110-1.dwg', 'A_M_20270110.dwg']);
  });
  it('hiçbir dosya listeden kaybolmaz', () => { const l = ['v1.dwg', 'R06.pdf', '20270111.dwg', '.gizli', 'a', '(1).dwg', '___.dwg', 'v1 (2).dwg', '- Kopya.txt'].map((x) => d(x)), g = grupla(l); expect(g.gruplar.reduce((t, x) => t + 1 + x.eskiler.length, 0) + g.yan.length).toBe(l.length); for (const x of g.gruplar) expect(x.baslik).not.toBe(''); });
  it('sunucuda aranacak kök', () => { expect(kokBul('Sahil_Rev09_Leke_Plani.dxf')).toBe('sahil'); expect(kokBul('Tip Planlar_20270102.dwg')).toBe('tipplanlar'); expect(kokBul('Kitap (1).xlsx')).toBe('kitap'); });
});

describe('klasör şablonu', () => {
  it('sunucudaki her ad biçimi temiz ada eşlenir', () => { for (const [a, b] of [['101_SHL_A_05_Avan_Proje', 'Avan Proje'], ['000_AAA_A_010_Ornek_Dosyalar', 'Ornek Dosyalar'], ['Alınan Dosyalar', 'Alınan Dosyalar'], ['05 Avan Proje', 'Avan Proje'], ['102_BGE_Claude', 'Claude'], ['D5 Render', 'D5 Render'], ['20270111', '20270111'], ['03_Sketch Up', 'SketchUp'], ['04_3Ds Max', '3ds Max']] as const) expect(klasorTemizle(a), a).toBe(b); });
  it('şablon sırasıyla gelir, şablonda olmayan klasör de kaybolmaz', () => {
    const l = ['Teslim', '011_SHL_A_012_AI_Codex', '011_SHL_A_011_AI_Claude', 'Model', '000_AAA_A_01_Alinan_Dosyalar', 'ALINAN eski'].map((ad) => ({ ad, yol: ad }));
    expect(klasorleriEsle(l).map((k) => [k.k, k.ad])).toEqual([['alinan', 'Alınan Dosyalar'], ['teslim', 'Teslim'], ['ai', 'AI WorkArea'], ['', 'AI Claude'], ['', 'ALINAN eski'], ['', 'Model']]);
  });
  it('proje adı', () => { const o = (ad: string) => { const p = projeOku({ ad, yol: ad, son: 0, klasorler: [], izler: [] }); return [p.no, p.kod, p.ad]; }; expect(o('101_SHL_Sahil_Konutları')).toEqual(['101', 'SHL', 'Sahil Konutları']); expect(o('109_İSK_ESKİ_823_1_İSKELE')).toEqual(['109', 'İSK', 'Eski 823 1 İskele']); expect(o('110_KÖV')).toEqual(['110', 'KÖV', 'KÖV']); });
});

describe('Toparla önerisi', () => {
  it.each([
    ['302_KTP_M_ALT_2_20270108 Model.pdf', 'KTP | Avan Proje'], ['SHL_Cephe_Son_V8.skp', 'SHL | Avan Proje, SketchUp'], ['ShlAplikasyon.dxf', 'SHL | Avan Proje, AutoCAD'], ['Atolye_4821_ZeminKat.pdf', 'ATL | Avan Proje'],
    ['KÜTÜPHANE KTP-MEKANİK TESİSAT-2027-01-09.rar', 'KTP | Alınan Dosyalar, 20270109'], ['Sahil gelenler.zip', 'SHL | Alınan Dosyalar, 20270111'], ['Ornek_Proje_7315 Ada Çalışma Alanı.dxf', 'BGE | Örnek Dosyalar'], ['Kreş_Zemin_Raporu.pdf', 'KRM | Raporlar'],
    ['103_ATL_Toplantı_20270108.docx', 'ATL | Toplantı Notları'], ['BGE_UP_Kesit.dwg', 'BGE | Uygulama Projesi'], ['Kütüphane idari_sartname (7).doc', 'KTP | Alınan Dosyalar, 20270111'], ['SHL Notlar.docx', 'SHL | Bilgiler'], ['KYM_Vaziyet.dwg', 'KYM | Alınan Dosyalar, 20270111'],
    ['plot.log', 'arşiv'], ['F22D16B1C.bak', 'arşiv'], ['Ekran görüntüsü 2027-01-10 205239.png', 'arşiv'], ['24650a24d180d8c00c04e30c8afa134f.jpg', 'arşiv'], ['Program_setup.exe', 'arşiv'],
    ['Kapı.dxf', '? SHL,ATL'], ['Kitap (1).xlsx', '? SHL,ATL'], ['WhatsApp Image 2027-01-08 at 15.37.59.jpeg', '? SHL,ATL'], ['Proje Plan Kat.dwg', '? SHL,ATL'], ['SHL_BGE_Karsilastirma.xlsx', '? SHL,BGE'],
  ])('%s → %s', (ad, b) => expect(kisa(oner(oge(ad), P))).toBe(b));
  it('numara başka olsa da harf koduna bakar ve bunu söyler', () => expect(projeBul('302_KTP_Model.pdf', P).neden).toBe('302_KTP, sunucuda 104_KTP olarak duruyor'));
  it('sunucuda öbür sürümü olan dosya onun yanına', () => { const o = oner(oge('Sahil_Rev09_Leke_Plani.dxf'), P, denemeBenzer); expect(kisa(o)).toBe('SHL | Avan Proje, AutoCAD'); expect(o.neden).toBe('Rev09 yeni sürüm olarak eklenir'); });
  it('adında başka proje varsa benzer dosya yanıltmaz', () => expect(kisa(oner(oge('BGE_Rev09_Leke_Plani.dxf'), P, [{ ...denemeBenzer[0]!, ad: 'BGE_Rev01_Leke_Plani.dxf' }]))).toBe('BGE | Avan Proje, AutoCAD'));
  it('tarihteki rakam ada numarası sanılmaz', () => expect(kisa(oner(oge('Liste_4821.01.2027.xlsx'), P))).not.toMatch(/^KTP/));
  it('hiç proje yoksa da çöker değil sorar', () => expect(oner(oge('Kapı.dxf'), [])).toEqual({ tur: 'soru', adaylar: [], neden: 'Adında proje izi yok' }));
});
