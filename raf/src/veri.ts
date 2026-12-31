/** Uydurma sunucu ve masa: tarayıcıda deneme, ekran görüntüsü ve denemeler için. Gerçek ad içermez. */
import type { Dosya } from './ad';
import type { Benzer, MasaOge } from './oner';
import type { Oge } from './masa/duzen';
import type { HamProje } from './sablon';

const K = 'F:\\Ornek\\Projeler', SB = ['01_Alinan_Dosyalar', '02_Gönderilen_Dosyalar', '03_Bilgiler', '04_Fotograflar', '05_Avan_Proje', '06_Uygulama_Projesi', '07_Toplantı_Notları', '08_Teslim', '09_Raporlar', '010_Ornek_Dosyalar', '011_AI_WorkArea'];
const AVAN = ['01_Autocad', '02_Arşiv', '03_Sketch Up', '05_Photoshop', '06_Görseller', '07_Teslim'];
export function denemeProjeleri(simdi: number): HamProje[] {
  const g = 864e5, p = (ad: string, son: number, yeni: Record<string, number> = {}, on = ad.split('_').slice(0, 2).join('_') + '_A_', izler: string[] = []): HamProje => { const yol = `${K}\\${ad}`; return { ad, yol, son: simdi - son * g, izler, klasorler: SB.map((s) => { const y = `${yol}\\${on}${s}`; return { ad: on + s, yol: y, yeni: yeni[s] ?? 0, altlar: /Avan/.test(s) ? AVAN.map((a) => ({ ad: a, yol: `${y}\\${a}` })) : [] }; }) }; };
  return [
    p('101_SHL_Sahil_Konutları', .1, { '05_Avan_Proje': 2, '01_Alinan_Dosyalar': 1 }), p('103_ATL_Atölye_4821 Ada', .4, { '08_Teslim': 1 }), p('102_BGE_Bağ_Evleri', 1.2, { '05_Avan_Proje': 1 }, undefined, ['7315']), p('104_KTP_Kütüphane', 6, {}, '000_AAA_A_'), p('105_KRM_Kreş_Binası', 12),
    { ad: '106_KYM_Kıyı Müzesi', yol: `${K}\\106_KYM_Kıyı Müzesi`, son: simdi - 40 * g, izler: [], klasorler: ['Alınan Dosyalar', 'Görseller', 'Model', 'Teslim'].map((ad) => ({ ad, yol: `${K}\\106_KYM_Kıyı Müzesi\\${ad}` })) },
    p('107_PZR_Pazar_Yeri', 60), p('108_OKL_Köy_Okulu', 90), p('109_ISK_Eski_İskele', 200),
  ];
}
export function denemeDosyalari(yol: string, simdi: number): { klasorler: { ad: string; yol: string }[]; dosyalar: Dosya[] } {
  const d = (ad: string, saat: number, boy = 4.2e6, yeni = false): Dosya => ({ ad, yol: `${yol}\\${ad}`, boy, zaman: simdi - saat * 36e5, yeni });
  if (/Autocad$/.test(yol)) return { klasorler: [{ ad: 'Ex', yol: `${yol}\\Ex` }], dosyalar: [...Array.from({ length: 12 }, (_, i) => d(`201_SHL_A_M_20270${i < 6 ? '105' : '111'}_Doğrama12_v${i + 1}.dwg`, 90 - i * 7.5, 6.1e6, i === 11)), ...Array.from({ length: 5 }, (_, i) => d(`201_SHL_A_M_20270110_Doğrama12_v${i + 5}.bak`, 60 - i)), ...Array.from({ length: 6 }, (_, i) => d(`Tip Planlar_2027010${i + 2}.dwg`, 170 - i * 33, 2.2e6, i === 5)), ...[6, 7, 8].map((r) => d(`Sahil_Rev0${r}_Leke_Plani.dxf`, 48 + (8 - r) * 20)), d('Arsa Sınırları.dxf', 150), d('201_SHL_A_M_20270103_cetvel.xlsx', 180), d('201_SHL_A_M_20270104_cetvel.xlsx', 170), d('201_SHL_A_M_20270104_cetvel.dwl', 170)] };
  if (/Alinan/.test(yol) && !/\\2027/.test(yol)) return { klasorler: ['20270111', '20261228_Zemin', '20261214'].map((ad) => ({ ad, yol: `${yol}\\${ad}` })), dosyalar: [d('Kurum Yazısı.pdf', 30, 3e5)] };
  if (/Avan_Proje$/.test(yol)) return { klasorler: AVAN.map((ad) => ({ ad, yol: `${yol}\\${ad}` })), dosyalar: [d('Avan Kapak.pdf', 200, 9e5)] };
  return { klasorler: [], dosyalar: [d('Örnek Notlar.docx', 80, 5e4), d('Örnek Tablo_R02.xlsx', 100, 7e4), d('Örnek Tablo_R01.xlsx', 140, 7e4)] };
}
export function denemeMasa(simdi: number): MasaOge[] {
  const M = 'C:\\Masa', o = (ad: string, saat = 5, tur: MasaOge['tur'] = 'dosya', boy = 3e6): MasaOge => ({ ad, yol: `${M}\\${ad}`, tur, boy, zaman: simdi - saat * 36e5 });
  return [
    o('302_KTP_M_ALT_2_20270108 Model.pdf'), o('Atolye_4821_ZeminKat.pdf', 8), o('SHL_Cephe_Son_V8.skp', 3), o('Sahil_Rev09_Leke_Plani.dxf', 2), o('KÜTÜPHANE KTP-MEKANİK TESİSAT-2027-01-09.rar', 30), o('Ornek_Proje_7315 Ada Çalışma Alanı.dxf', 50), o('plot.log', 20), o('A1B2C3D4E.bak', 20), o('Ağaç.skb', 21), o('Ekran görüntüsü 2027-01-10 205239.png', 26), o('Kapı.dxf', 27), o('Kitap (1).xlsx', 28), o('Eski Notlar', 400, 'klasor', 0),
    ...['AutoCAD 2027', 'SketchUp 2026', 'D5 Render', 'Lumion', 'Photoshop', 'MYND BIM', 'Eskiz'].map((ad) => o(ad + '.lnk', 900, 'kisayol')),
  ];
}
export const denemeBenzer: Benzer[] = [{ ad: 'Sahil_Rev08_Leke_Plani.dxf', yol: `${K}\\101_SHL_Sahil_Konutları\\101_SHL_A_05_Avan_Proje\\01_Autocad\\Sahil_Rev08_Leke_Plani.dxf`, zaman: 1 }];
/** Dolu bir masa: masa düzeni denemeleri ve görüntüleri için */
export function denemeDoluMasa(simdi: number): Oge[] {
  const M = 'C:\\Masa', o = (ad: string, saat: number, tur: Oge['tur'] = 'dosya'): Oge => ({ ad, yol: `${M}\\${ad}`, tur, boy: 2e6, zaman: simdi - saat * 36e5 });
  return [{ ad: 'Geri Dönüşüm Kutusu', yol: '::{645FF040-5081-101B-9F08-00AA002F954E}', tur: 'ozel', boy: 0, zaman: 0 }, ...['AutoCAD 2027', 'SketchUp 2026', 'LayOut 2026', 'D5 Render', 'Lumion', 'Photoshop', '3ds Max 2027', 'Revit 2027', 'Chrome', 'Excel', 'MYND BIM', 'Spotify'].map((ad) => o(ad + '.lnk', 900, 'kisayol')),
    o('SHL_Cephe_Son_V8.skp', 3), o('Sahil_Rev09_Leke_Plani.dxf', 2), o('Vaziyet Planı_R03.dwg', 26), o('Kapı.dxf', 27), o('Merdiven Kesiti.dwg', 74), o('Ağaç.skb', 120), o('4821 Ada Kütle.rvt', 150),
    o('302_KTP_M_ALT_2_20270108 Model.pdf', 5), o('Atolye_4821_ZeminKat.pdf', 8), o('Mahal Listesi.xlsx', 28), o('Teklif Taslağı.docx', 50), o('Toplantı Notları.docx', 97), o('Zemin Etüdü.pdf', 190),
    o('Ekran görüntüsü 2027-01-10 205239.png', 26), o('Cephe Taş Referans.jpg', 31), o('Giriş Saçağı.png', 55), o('Peyzaj Fikir.jpg', 140),
    o('Eski Notlar', 400, 'klasor'), o('Render Çıktıları', 90, 'klasor'), o('Malzeme Örnekleri', 700, 'klasor'), o('KÜTÜPHANE KTP-MEKANİK TESİSAT.rar', 30), o('Yazı Tipleri.zip', 600)];
}
