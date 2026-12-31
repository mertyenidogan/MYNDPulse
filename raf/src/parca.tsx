/** Ekranların ortak parçaları */
import type { ComponentChildren } from 'preact';
import { iste } from './kabuk';

export const LOGO = 'M0 102.02L0 0.001L108.68 0.001L108.68 102.02L86.986 102.02L86.986 26.526L54.34 78.556L21.694 26.526L21.694 102.02ZM121.564 0.003L153.66 68.128L153.66 102.022L175.242 102.022L175.242 63.559L145.293 0ZM176.01 23.986L187.463 48.291L212.853 0.003L188.62 0.003ZM222.468 102.02L222.468 0.001L250.195 0.001L295.227 71.946L295.227 0.001L316.921 0.001L316.921 102.02L289.499 102.02L244.039 29.386L244.039 102.02ZM356.025 20.488L356.025 80.844L373.514 80.844C383.833 80.844 391.674 78.281 397.036 73.153C402.399 68.025 405.079 60.519 405.079 50.631C405.079 40.745 402.408 33.249 397.066 28.144C391.724 23.04 383.874 20.488 373.514 20.488ZM373.027 0.001C382.777 0.001 390.079 0.519 394.934 1.553C399.788 2.588 404.124 4.302 407.944 6.692C414.606 10.786 419.745 16.672 423.361 24.351C426.977 32.031 428.785 40.929 428.785 51.045C428.785 61.116 426.977 69.991 423.361 77.671C419.745 85.351 414.606 91.259 407.944 95.398C404.124 97.79 399.788 99.491 394.934 100.502C390.079 101.514 382.777 102.02 373.027 102.02L332.321 102.02L332.321 0.001Z';
export const px = (n: number) => `${n}px`;
export interface Bildiri { soz: string; geri?: string; kotu?: string[] }
export const Ust = ({ geri, ad }: { geri?: () => void; ad?: string }) => <header class="ust">
  {geri ? <button type="button" class="geri" onClick={geri}><svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16"><path d="M10 3L5 8l5 5" /></svg>{ad}</button> : <div class="ad"><svg role="img" aria-label="MYND" viewBox="0 0 428.785 102.022" width="46" height="11"><path fill="currentColor" fill-rule="evenodd" d={LOGO} /></svg><span>Raf</span></div>}
  <button type="button" class="menu" aria-label="Menü" onClick={() => void iste('menu')}><svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16"><circle cx="3" cy="8" r="1.3" /><circle cx="8" cy="8" r="1.3" /><circle cx="13" cy="8" r="1.3" /></svg></button>
</header>;
export const Tik = ({ var_, ad, degis, kapali }: { var_: boolean; ad: string; degis: () => void; kapali?: boolean }) => <button type="button" role="checkbox" aria-checked={var_} aria-label={ad} disabled={!!kapali} class={`tik${var_ ? ' bitti' : ''}`} onClick={degis}><span>{var_ && <svg aria-hidden="true" viewBox="0 0 12 12" width="11" height="11"><path d="M2.5 6.4l2.4 2.4 4.6-5.2" /></svg>}</span></button>;
/** Aranan harfler kalın; ad yine tek parça okunur */
export const Satir = ({ ac, children, sinif = '', baslik }: { ac: () => void; children: ComponentChildren; sinif?: string; baslik?: string }) => <button type="button" class={`dosya ${sinif}`} title={baslik} onClick={ac}>{children}</button>;
/** Gösterilecek dosya sürüklenmesi mi (yazı ya da resim parçası değil) */
export const dosyaMi = (e: DragEvent) => !!e.dataTransfer && [...e.dataTransfer.types].includes('Files');
export const yeniGrup = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
