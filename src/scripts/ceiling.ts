// The ceiling seen from below, in one-point perspective (formula: design/sketch/hero.html).
// Every change is a new canvas over the previous one, uncovered from top to bottom.
type Pt = [number, number];
export interface Shape { rail: boolean; mm: number }

function paint(canvas: HTMLCanvasElement, W: number, H: number, { rail, mm }: Shape) {
  const css = getComputedStyle(document.documentElement);
  const color = (name: string) => css.getPropertyValue(name).trim();
  const [front, face, side, gap] = ["--color-accent", "--color-rib-face", "--color-rib-side", "--color-surface"].map(color);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  const g = canvas.getContext("2d");
  if (!g) return;
  g.scale(dpr, dpr);
  g.fillStyle = gap;
  g.fillRect(0, 0, W, H);

  const wide = W > 600;
  const f = wide ? 1150 : 620;
  const h = 1; // height of the ceiling above the eye, m
  const hz = H + (wide ? 330 : 190); // horizon
  const q = mm / 1000; // cell, m
  const rib = rail ? 0.035 : 0.03; // rib height is schematic
  const t = rail ? 0.035 : 0.01;
  const step = rail ? q + 0.035 : q;
  const cx = W * (wide ? 0.62 : 0.5);
  const P = (x: number, y: number, z: number): Pt => [cx + (f * x) / z, hz - (f * y) / z];
  const quad = (a: Pt, b: Pt, c: Pt, d: Pt) => { g.moveTo(...a); g.lineTo(...b); g.lineTo(...c); g.lineTo(...d); g.closePath(); };
  const fill = (style: string, path: () => void) => { g.fillStyle = style; g.beginPath(); path(); g.fill(); };

  const near = ((f * h) / hz) * 0.9;
  const far = ((f * h) / (hz - H)) * 1.08;
  const dz = q;
  if (rail) {
    // A rail is one piece from the nearest edge to the farthest; the fronts hang lowest, so they go last.
    const z = 0.3;
    const z2 = far + dz;
    const n = Math.ceil((W * 0.7 * z2) / f / step);
    const each = (draw: (x: number) => void) => { for (let i = -n; i <= n; i++) draw(i * step); };
    fill(side, () => each((x) => {
      const e = x + (x < 0 ? t / 2 : -t / 2);
      quad(P(e, h + rib, z), P(e, h + rib, z2), P(e, h, z2), P(e, h, z));
    }));
    fill(front, () => each((x) => quad(P(x - t / 2, h, z), P(x + t / 2, h, z), P(x + t / 2, h, z2), P(x - t / 2, h, z2))));
    return;
  }
  for (let k = Math.ceil(far / dz); k >= Math.floor(near / dz) - 1; k--) {
    const z = Math.max(k * dz, 0.3);
    const z2 = Math.max(k * dz + dz, z);
    const n = Math.ceil((W * 0.7 * z2) / f / step);
    const X = n * step;
    fill(face, () => quad(P(-X, h + rib, z2), P(X, h + rib, z2), P(X, h, z2), P(-X, h, z2)));
    fill(side, () => {
      for (let i = -n; i <= n; i++) {
        const e = i * step + (i < 0 ? t / 2 : -t / 2);
        quad(P(e, h + rib, z), P(e, h + rib, z2), P(e, h, z2), P(e, h, z));
      }
    });
    fill(front, () => {
      for (let i = -n; i <= n; i++) {
        const x = i * step;
        quad(P(x - t / 2, h, z), P(x + t / 2, h, z), P(x + t / 2, h, z2), P(x - t / 2, h, z2));
      }
      quad(P(-X, h, z2), P(X, h, z2), P(X, h, z2 + t), P(-X, h, z2 + t));
    });
  }
}

export class Ceiling {
  private shape: Shape | null = null;
  private top: HTMLCanvasElement | null = null;
  private width = 0;
  private height = 0;

  constructor(private host: HTMLElement) {
    new ResizeObserver(() => {
      if (!this.shape || (host.clientWidth === this.width && host.clientHeight === this.height)) return;
      this.layer(this.shape, false);
    }).observe(host);
  }

  show(shape: Shape, label: string, animate: boolean) {
    this.host.setAttribute("aria-label", label);
    if (this.shape && this.shape.mm === shape.mm && this.shape.rail === shape.rail) return;
    this.shape = shape;
    this.layer(shape, animate);
  }

  private layer(shape: Shape, animate: boolean) {
    this.width = this.host.clientWidth;
    this.height = this.host.clientHeight;
    if (!this.width || !this.height) return;
    const canvas = document.createElement("canvas");
    paint(canvas, this.width, this.height, shape);
    const old = this.top;
    // A quick second press drops everything under the last finished-looking layer.
    this.host.querySelectorAll("canvas").forEach((c) => c !== old && c.remove());
    this.host.append(canvas);
    this.top = canvas;
    if (!animate) { old?.remove(); return; }
    canvas.animate(
      [{ clipPath: "inset(0 0 100% 0)", opacity: 0.6 }, { clipPath: "inset(0 0 0 0)", opacity: 1 }],
      { duration: this.width > 600 ? 450 : 300, easing: "cubic-bezier(.2,.7,.2,1)" },
    ).onfinish = () => old?.remove();
  }
}
