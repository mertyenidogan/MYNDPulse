import type { Box, XY } from '../core/types';
/** Ekran (CSS piksel, Y aşağı) ⇄ plan (cm, Y yukarı) */
export class Camera {
  x = 0; y = 0; /** piksel / cm */ z = 1; w = 1; h = 1;
  min = 0.004; max = 60;
  toScreen(p: XY): XY { return [(p[0] - this.x) * this.z + this.w / 2, (this.y - p[1]) * this.z + this.h / 2]; }
  toWorld(p: XY): XY { return [(p[0] - this.w / 2) / this.z + this.x, this.y - (p[1] - this.h / 2) / this.z]; }
  box(): Box { const a = this.toWorld([0, this.h]), b = this.toWorld([this.w, 0]); return [a[0], a[1], b[0], b[1]]; }
  pan(dx: number, dy: number) { this.x -= dx / this.z; this.y += dy / this.z; }
  zoomAt(s: XY, k: number) { const a = this.toWorld(s); this.z = Math.min(this.max, Math.max(this.min, this.z * k)); const b = this.toWorld(s); this.x += a[0] - b[0]; this.y += a[1] - b[1]; }
  /** Kutuyu görünür alana sığdırır; pad: panellerin kapladığı kenarlar (piksel) */
  fit(b: Box, pad: [number, number, number, number] = [24, 24, 24, 24]) {
    const [t, r, bt, l] = pad, W = Math.max(60, this.w - l - r), H = Math.max(60, this.h - t - bt), bw = Math.max(1, b[2] - b[0]), bh = Math.max(1, b[3] - b[1]);
    this.z = Math.min(this.max, Math.max(this.min, Math.min(W / bw, H / bh)));
    this.x = (b[0] + b[2]) / 2 - (l - r) / 2 / this.z; this.y = (b[1] + b[3]) / 2 + (t - bt) / 2 / this.z;
  }
  apply(c: CanvasRenderingContext2D, dpr: number) { c.setTransform(this.z * dpr, 0, 0, -this.z * dpr, (this.w / 2 - this.x * this.z) * dpr, (this.h / 2 + this.y * this.z) * dpr); }
}
