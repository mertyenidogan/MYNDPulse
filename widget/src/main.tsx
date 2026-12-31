import { render } from 'preact';
import './stil.css';
import { Widget } from './Widget';
import { denemeKaynagi } from './deneme';
import { iste, kabukVar, type Acilis, type Kapsam, type Mod, type Stil, type Ton } from './kabuk';
import type { PulseAyar } from './firebase';
import type { Kaynak } from './kaynak';
import { gunYap } from './tarih';

const s = new URLSearchParams(location.search), kok = document.getElementById('kok')!;
async function basla() {
  const acilis: Acilis = (await iste<Acilis | null>('basla')) ?? { mod: (s.get('mod') as Mod) || 'normal', kapsam: (s.get('kapsam') as Kapsam) || 'ben', en: +(s.get('en') ?? innerWidth), boy: +(s.get('boy') ?? innerHeight), sunucu: null, stil: (s.get('stil') as Stil) || 'kart', ton: { yazi: (s.get('ton') as Ton['yazi']) || 'acik', doku: .1, karisik: s.has('karisik') }, onde: s.has('onde') };
  const ayar = s.has('deneme') ? null : await fetch('pulse-ayar.json').then((y) => (y.ok ? (y.json() as Promise<PulseAyar>) : null)).catch(() => null);
  let kaynak: Kaynak, bugunVer: (() => string) | undefined, simdiVer: (() => number) | undefined;
  if (ayar?.firebase) kaynak = (await import('./firebase')).pulseKaynagi(ayar);
  else {
    const g = s.get('bugun'); if (g) bugunVer = () => g; const bugun = g ?? gunYap(new Date()), sa = s.get('saat') ?? (kabukVar ? '' : '10:05'); if (sa) simdiVer = () => +new Date(`${bugun}T${sa}`);
    kaynak = denemeKaynagi(bugun, s.get('hal') === 'giris' ? { durum: 'giris', ben: null } : {});
    if (!kabukVar) { const t = (sa: number) => +new Date(`${bugun}T12:00`) - sa * 36e5; acilis.sunucu = { kok: 'F:\\Ornek', durum: 'hazir', klasorler: [{ kod: 'SHL', no: '101', yol: 'F:\\Ornek\\101_SHL_Sahil' }], dosyalar: [{ ad: '101_SHL_Kat Planları_R04.dwg', yer: '03_Cizim', kod: 'SHL', zaman: t(1), sayi: 3, yol: 'F:\\Ornek\\1' }, { ad: 'Zemin Raporu.pdf', yer: '01_Alinan_Dosyalar', kod: 'BGE', zaman: t(3), sayi: 1, yol: 'F:\\Ornek\\2' }, { ad: 'Cephe Seçenekleri.pdf', yer: '05_Sunum', kod: 'ATL', zaman: t(26), sayi: 1, yol: 'F:\\Ornek\\3' }, { ad: '104_KTP_Mahal Listesi.xlsx', yer: '04_Tablolar', kod: 'KTP', zaman: t(70), sayi: 2, yol: 'F:\\Ornek\\4' }] }; }
  }
  render(<Widget kaynak={kaynak} acilis={acilis} {...(bugunVer ? { bugunVer } : {})} {...(simdiVer ? { simdiVer } : {})} />, kok);
}
void basla();
