import { render } from 'preact';
import './stil.css';
import { iste, type Acilis } from './kabuk';
import { Raf } from './Raf';

const g = new URLSearchParams(location.search).get('bugun'), kok = document.getElementById('kok')!;
void iste<Acilis>('basla').then((acilis) => render(<Raf acilis={acilis} {...(g ? { simdiVer: () => +new Date(g) } : {})} />, kok));
