import { render } from 'preact';
import './stil.css';
import { iste, type Acilis, type MasaAcilis } from './kabuk';
import { Masa } from './masa/Masa';
import { Raf } from './Raf';

const s = new URLSearchParams(location.search), g = s.get('bugun'), kok = document.getElementById('kok')!, saat = g ? { simdiVer: () => +new Date(g) } : {};
if (s.has('masa')) void iste<MasaAcilis>('masaBasla').then((acilis) => render(<Masa acilis={acilis} {...saat} />, kok));
else void iste<Acilis>('basla').then((acilis) => render(<Raf acilis={acilis} {...saat} />, kok));
