import { Settings } from './types';
import { hexToRgb, mix, rgbToHex } from './draw';

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function adjust(hex: string, brightness: number, contrast: number) {
  const [r, g, b] = hexToRgb(hex);
  const f = (v: number) => ((v / 255 - 0.5) * contrast + 0.5) * brightness * 255;
  return rgbToHex(f(r), f(g), f(b));
}

function soft(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, rot: number, rgb: string, a: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(rx, ry);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, `rgba(${rgb},${a})`);
  g.addColorStop(0.55, `rgba(${rgb},${a * 0.85})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, s: Settings) {
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  const m = Math.max(w, h);
  let col = s.backdropOn ? adjust(s.backdropColor, s.backdropBrightness, s.backdropContrast) : '#26292a';
  if (!s.backdropOn) col = adjust(col, s.backdropBrightness, 1);
  const g = ctx.createRadialGradient(w * 0.5, h * 0.4, 0, w * 0.5, h * 0.45, m * 0.78);
  g.addColorStop(0, mix(col, '#ffffff', 0.34));
  g.addColorStop(0.55, col);
  g.addColorStop(1, mix(col, '#000000', 0.42));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  const kind = s.backdropLight;
  if (kind !== 'None') {
    const R = rng(11);
    const inv = s.invertLight;
    const rgb = inv ? '255,255,255' : '0,0,0';
    const A = (inv ? 0.32 : 0.3) * Math.min(1.6, s.backdropContrast);
    if (inv) { ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(0, 0, w, h); }
    switch (kind) {
      case 'Leaf shadows':
        for (let i = 0; i < 34; i++) {
          const x = R() * w * 1.1 - w * 0.05, y = R() * h * 1.1 - h * 0.05;
          const rx = (0.025 + R() * 0.045) * m, ry = rx * (1.8 + R() * 1.8);
          soft(ctx, x, y, rx, ry, R() * Math.PI, rgb, A * (0.6 + R() * 0.6));
        }
        break;
      case 'Window blinds':
        ctx.save();
        ctx.translate(w / 2, h / 2); ctx.rotate(-0.42);
        for (let y = -m; y < m; y += m * 0.15) {
          const gr = ctx.createLinearGradient(0, y, 0, y + m * 0.085);
          gr.addColorStop(0, `rgba(${rgb},0)`); gr.addColorStop(0.25, `rgba(${rgb},${A * 1.2})`); gr.addColorStop(0.75, `rgba(${rgb},${A * 1.2})`); gr.addColorStop(1, `rgba(${rgb},0)`);
          ctx.fillStyle = gr; ctx.fillRect(-m, y, m * 2, m * 0.085);
        }
        ctx.restore();
        break;
      case 'Soft spotlight': {
        const sg = ctx.createRadialGradient(w * 0.5, h * 0.45, m * 0.05, w * 0.5, h * 0.45, m * 0.7);
        sg.addColorStop(0, `rgba(${rgb},0)`); sg.addColorStop(1, `rgba(${rgb},${A * 2.4})`);
        ctx.fillStyle = sg; ctx.fillRect(0, 0, w, h);
        break;
      }
      case 'Dappled light':
        for (let i = 0; i < 90; i++) soft(ctx, R() * w, R() * h, (0.012 + R() * 0.03) * m, (0.012 + R() * 0.03) * m, 0, rgb, A * (0.5 + R() * 0.7));
        break;
      case 'Diagonal beams':
        ctx.save();
        ctx.translate(w / 2, h / 2); ctx.rotate(0.6);
        for (let k = -2; k <= 2; k++) {
          const x = k * m * 0.3;
          const gr = ctx.createLinearGradient(x, 0, x + m * 0.16, 0);
          gr.addColorStop(0, `rgba(${rgb},0)`); gr.addColorStop(0.5, `rgba(${rgb},${A * 1.1})`); gr.addColorStop(1, `rgba(${rgb},0)`);
          ctx.fillStyle = gr; ctx.fillRect(x, -m, m * 0.16, m * 2);
        }
        ctx.restore();
        break;
      case 'Window frame':
        ctx.save();
        ctx.translate(w * 0.5, h * 0.45); ctx.rotate(-0.12);
        for (const [x, y, bw, bh] of [[-0.02, -1, 0.05, 2], [-1, -0.02, 2, 0.05], [-0.62, -1, 0.04, 2], [0.5, -1, 0.04, 2]]) {
          const gx = ctx.createLinearGradient(x * m, 0, (x + bw) * m, 0);
          gx.addColorStop(0, `rgba(${rgb},0)`); gx.addColorStop(0.5, `rgba(${rgb},${A * 1.3})`); gx.addColorStop(1, `rgba(${rgb},0)`);
          ctx.fillStyle = bw >= 1 ? 'rgba(0,0,0,0)' : gx;
          if (bw < 1) ctx.fillRect(x * m, y * m, bw * m, bh * m);
          else {
            const gy = ctx.createLinearGradient(0, y * m, 0, (y + bh) * m);
            gy.addColorStop(0, `rgba(${rgb},0)`); gy.addColorStop(0.5, `rgba(${rgb},${A * 1.3})`); gy.addColorStop(1, `rgba(${rgb},0)`);
            ctx.fillStyle = gy; ctx.fillRect(x * m, y * m, bw * m, bh * m);
          }
        }
        ctx.restore();
        break;
      case 'Palm fronds':
        for (let f = 0; f < 7; f++) {
          const a = Math.PI * (0.55 + f * 0.08) + R() * 0.1;
          for (let k = 0; k < 18; k++) {
            const t = k / 18;
            const bx = w * 1.02 + Math.cos(a) * m * 0.9 * t, by = -h * 0.05 + Math.sin(a) * m * 0.9 * t;
            soft(ctx, bx, by, m * 0.012, m * 0.05 * (1 - t * 0.5), a + 0.8, rgb, A * 1.1);
            soft(ctx, bx, by, m * 0.012, m * 0.05 * (1 - t * 0.5), a - 0.8, rgb, A * 1.1);
          }
        }
        break;
      case 'Bokeh':
        for (let i = 0; i < 40; i++) {
          const rr = (0.02 + R() * 0.05) * m;
          soft(ctx, R() * w, R() * h, rr, rr, 0, inv ? '0,0,0' : '255,255,255', 0.2 + R() * 0.2);
        }
        break;
      case 'Ripples':
        ctx.lineWidth = m * 0.012;
        for (let i = 1; i < 14; i++) {
          ctx.strokeStyle = `rgba(${rgb},${A * (1 - i / 16)})`;
          ctx.beginPath(); ctx.ellipse(w * 0.3, h * 0.35, i * m * 0.07, i * m * 0.05, 0, 0, Math.PI * 2); ctx.stroke();
        }
        break;
      default: break;
    }
  }
  ctx.restore();
}
