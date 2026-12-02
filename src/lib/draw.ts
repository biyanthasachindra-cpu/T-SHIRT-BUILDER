import { Gradient, Layer, Settings, Unit } from './types';
import { Layout, PlacedPiece, bbox } from './garments';

// ------------------------------------------------------------------ units
export const toUnit = (cm: number, u: Unit) => (u === 'mm' ? cm * 10 : u === 'in' ? cm / 2.54 : cm);
export const fromUnit = (v: number, u: Unit) => (u === 'mm' ? v / 10 : u === 'in' ? v * 2.54 : v);
export const fmtUnit = (cm: number, u: Unit) => {
  const v = toUnit(cm, u);
  return u === 'mm' ? String(Math.round(v)) : u === 'in' ? v.toFixed(1) : String(Math.round(v * 10) / 10);
};

// ------------------------------------------------------------------ colour helpers
export function hexToRgb(hex: string): [number, number, number] {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export const rgbToHex = (r: number, g: number, b: number) =>
  '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
export function mix(a: string, b: string, t: number) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return rgbToHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
}
export const lum = (hex: string) => { const [r, g, b] = hexToRgb(hex); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };

// ------------------------------------------------------------------ image registry
const imgCache = new Map<string, HTMLImageElement>();
const imgListeners = new Set<() => void>();
export const onImageLoaded = (fn: () => void) => { imgListeners.add(fn); return () => imgListeners.delete(fn); };
export function getImage(src: string): HTMLImageElement | null {
  let img = imgCache.get(src);
  if (!img) {
    img = new Image();
    img.onload = () => imgListeners.forEach((f) => f());
    img.src = src;
    imgCache.set(src, img);
  }
  return img.complete && img.naturalWidth ? img : null;
}
export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => { imgCache.set(src, img); res(img); };
    img.onerror = rej;
    img.src = src;
  });
}

// ------------------------------------------------------------------ noise
function hash(x: number, y: number, s: number) {
  let h = (x * 374761393 + y * 668265263 + s * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function vnoise(x: number, y: number, s: number) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x: number, y: number, s = 1, oct = 4) {
  let v = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { v += a * vnoise(x * f, y * f, s + i * 17); f *= 2; a *= 0.5; }
  return v;
}
const sstep = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ------------------------------------------------------------------ wash overlays
const washCache = new Map<string, HTMLCanvasElement>();
export function washCanvas(name: string): HTMLCanvasElement | null {
  if (name === 'None') return null;
  const hit = washCache.get(name);
  if (hit) return hit;
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const img = g.createImageData(S, S);
  const d = img.data;
  for (let py = 0; py < S; py++) {
    for (let px = 0; px < S; px++) {
      const x = px / S, y = py / S;
      let white = 0, dark = 0;
      switch (name) {
        case 'Stone wash': {
          const n = fbm(x * 7, y * 7, 3);
          white = sstep(0.5, 0.78, n) * 0.4; dark = sstep(0.46, 0.2, n) * 0.22;
          break;
        }
        case 'Acid wash': {
          const n = fbm(x * 4, y * 4, 5, 5);
          const v = Math.abs(n - 0.5) * 2;
          white = sstep(0.22, 0.02, v) * 0.7 + sstep(0.55, 0.75, fbm(x * 9, y * 9, 8)) * 0.25;
          dark = sstep(0.5, 0.25, n) * 0.25;
          break;
        }
        case 'Vintage fade': {
          const n = fbm(x * 10, y * 10, 4, 3);
          white = 0.16 + sstep(0.55, 0.8, n) * 0.18; dark = hash(px, py, 3) > 0.985 ? 0.25 : 0;
          break;
        }
        case 'Tie-dye': {
          const dx = x - 0.5, dy = y - 0.5;
          const r = Math.hypot(dx, dy) * 34 + fbm(x * 5, y * 5, 2) * 5;
          const s = Math.sin(r);
          white = s > 0.35 ? 0.45 : 0; dark = s < -0.35 ? 0.35 : 0;
          break;
        }
        case 'Speckle': {
          const h = hash(px >> 1, py >> 1, 9);
          white = h > 0.965 ? 0.55 : 0; dark = h < 0.02 ? 0.4 : 0;
          break;
        }
        case 'Sun-faded': {
          const n = fbm(x * 6, y * 6, 1);
          white = Math.max(0, 0.5 - y * 0.55) * (0.6 + n * 0.6);
          break;
        }
        case 'Snow wash': {
          const n = fbm(x * 12, y * 12, 11, 4);
          white = sstep(0.5, 0.7, n) * 0.6; dark = sstep(0.35, 0.15, n) * 0.12;
          break;
        }
        case 'Garment dye': {
          const n = fbm(x * 3, y * 3, 14, 3);
          dark = sstep(0.3, 0.8, n) * 0.25; white = sstep(0.4, 0.15, n) * 0.12;
          break;
        }
        case 'Oil spots': {
          const n = fbm(x * 5, y * 5, 21, 3);
          const ring = sstep(0.62, 0.64, n) - sstep(0.7, 0.72, n);
          dark = sstep(0.7, 0.8, n) * 0.5 + ring * 0.2;
          break;
        }
        case 'Grunge': {
          const n = fbm(x * 16, y * 16, 31, 5);
          dark = sstep(0.55, 0.85, n) * 0.4; white = sstep(0.42, 0.2, n) * 0.25;
          break;
        }
        default: break;
      }
      const i = (py * S + px) * 4;
      if (white >= dark) { d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = Math.min(255, white * 255); }
      else { d[i] = d[i + 1] = d[i + 2] = 0; d[i + 3] = Math.min(255, dark * 255); }
    }
  }
  g.putImageData(img, 0, 0);
  washCache.set(name, c);
  return c;
}

// ------------------------------------------------------------------ text measure
let mctx: CanvasRenderingContext2D | null = null;
export function fontString(l: Layer, px: number) {
  return `${l.italic ? 'italic ' : ''}${l.bold ? 'bold ' : ''}${px}px "${l.font || 'Impact'}", Impact, Arial, sans-serif`;
}
export const DEFAULT_LINE_HEIGHT = 1.18;
export const lineHeightOf = (l: Layer) => l.lineHeight || DEFAULT_LINE_HEIGHT;

export function textBox(l: Layer): { w: number; h: number } {
  if (!mctx) mctx = document.createElement('canvas').getContext('2d')!;
  const size = l.size || 6;
  mctx.font = fontString(l, 100);
  mctx.letterSpacing = `${(l.letterSpacing || 0) * 100}px`;
  const lines = (l.text || ' ').split('\n');
  let mw = 0;
  for (const ln of lines) mw = Math.max(mw, mctx.measureText(ln || ' ').width);
  mctx.letterSpacing = '0px';
  return { w: Math.max(1, (mw * size) / 100 + (l.outline || 0) * 2), h: lines.length * size * lineHeightOf(l) };
}

/** Linear / radial / angle (conic) gradient centred on the layer origin, in layer space. */
export function gradientStyle(ctx: CanvasRenderingContext2D, g: Gradient, w: number, h: number): CanvasGradient {
  const r = Math.max(w, h) / 2;
  const a = (g.angle * Math.PI) / 180;
  let fill: CanvasGradient;
  if (g.type === 'radial') fill = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  else if (g.type === 'angle') fill = ctx.createConicGradient(a, 0, 0);
  else fill = ctx.createLinearGradient(-Math.cos(a) * r, -Math.sin(a) * r, Math.cos(a) * r, Math.sin(a) * r);
  for (const st of g.stops) fill.addColorStop(Math.min(1, Math.max(0, st.pos)), st.color);
  return fill;
}

const tintCache = new WeakMap<HTMLImageElement, Map<string, HTMLCanvasElement>>();
/** Solid colour fill that keeps the image transparency (used for "Fill with colour"). */
function tintedSource(img: HTMLImageElement, color: string): HTMLCanvasElement {
  let per = tintCache.get(img);
  if (!per) { per = new Map(); tintCache.set(img, per); }
  const hit = per.get(color);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = img.naturalWidth || img.width; c.height = img.naturalHeight || img.height;
  const g = c.getContext('2d')!;
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  per.set(color, c);
  return c;
}

const htCache = new WeakMap<HTMLImageElement, HTMLCanvasElement>();
/** Renders an image as a halftone: one dot per cell, sized by darkness, in the cell's average colour. */
function halftoneSource(img: HTMLImageElement): HTMLCanvasElement {
  const hit = htCache.get(img);
  if (hit) return hit;
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const src = document.createElement('canvas');
  src.width = iw; src.height = ih;
  const sg = src.getContext('2d', { willReadFrequently: true })!;
  sg.drawImage(img, 0, 0);
  const d = sg.getImageData(0, 0, iw, ih).data;
  const out = document.createElement('canvas');
  out.width = iw; out.height = ih;
  const og = out.getContext('2d')!;
  const cell = Math.max(4, Math.round(Math.max(iw, ih) / 90));
  for (let cy = 0; cy < ih; cy += cell) {
    for (let cx = 0; cx < iw; cx += cell) {
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      const ye = Math.min(ih, cy + cell), xe = Math.min(iw, cx + cell);
      for (let y = cy; y < ye; y++) for (let x = cx; x < xe; x++) {
        const i = (y * iw + x) * 4;
        const al = d[i + 3] / 255;
        r += d[i] * al; g += d[i + 1] * al; b += d[i + 2] * al; a += al; n++;
      }
      if (n === 0 || a / n < 0.08) continue;
      const cover = a / n; // share of the cell that is opaque
      const rr = r / a, gg = g / a, bb = b / a;
      const lum = (0.299 * rr + 0.587 * gg + 0.114 * bb) / 255;
      // dot size follows coverage; darker tones get slightly larger dots (light art still shows)
      const radius = (cell / 2) * Math.sqrt(cover) * (0.55 + 0.45 * (1 - lum));
      if (radius < 0.3) continue;
      og.fillStyle = `rgb(${rr | 0},${gg | 0},${bb | 0})`;
      og.beginPath();
      og.arc(cx + cell / 2, cy + cell / 2, radius, 0, Math.PI * 2);
      og.fill();
    }
  }
  htCache.set(img, out);
  return out;
}

/** Draws an image layer with its crop, colour inversion, hue, saturation and tint applied. */
function drawImageLayer(ctx: CanvasRenderingContext2D, l: Layer, img: HTMLImageElement) {
  const c = l.crop || { l: 0, r: 0, t: 0, b: 0 };
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const keepW = 1 - c.l - c.r, keepH = 1 - c.t - c.b;
  const filters: string[] = [];
  if (l.invert) filters.push('invert(1)');
  if (l.hue) filters.push(`hue-rotate(${l.hue}deg)`);
  if (l.sat !== undefined && l.sat !== 100) filters.push(`saturate(${l.sat}%)`);
  const prev = ctx.filter;
  ctx.filter = filters.length ? filters.join(' ') : 'none';
  const src: CanvasImageSource = l.halftone ? halftoneSource(img) : l.tint ? tintedSource(img, l.tint) : img;
  ctx.drawImage(
    src,
    c.l * iw, c.t * ih, keepW * iw, keepH * ih,
    -l.w / 2 + c.l * l.w, -l.h / 2 + c.t * l.h, l.w * keepW, l.h * keepH,
  );
  ctx.filter = prev;
}

// ------------------------------------------------------------------ layer drawing (cm space)
export function shapePath(ctx: CanvasRenderingContext2D, kind: string, w: number, h: number) {
  const x = -w / 2, y = -h / 2;
  ctx.beginPath();
  switch (kind) {
    case 'circle': ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2); break;
    case 'rounded': {
      const r = Math.min(w, h) * 0.22;
      ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); break;
    }
    case 'triangle': ctx.moveTo(0, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath(); break;
    case 'diamond': ctx.moveTo(0, y); ctx.lineTo(x + w, 0); ctx.lineTo(0, y + h); ctx.lineTo(x, 0); ctx.closePath(); break;
    case 'star': {
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 ? 0.42 : 1;
        const px = Math.cos(a) * (w / 2) * r, py = Math.sin(a) * (h / 2) * r;
        if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
      ctx.closePath(); break;
    }
    case 'heart': {
      ctx.moveTo(0, h * 0.5);
      ctx.bezierCurveTo(-w * 0.62, h * 0.08, -w * 0.5, -h * 0.5, 0, -h * 0.18);
      ctx.bezierCurveTo(w * 0.5, -h * 0.5, w * 0.62, h * 0.08, 0, h * 0.5);
      ctx.closePath(); break;
    }
    case 'line': ctx.rect(x, -Math.max(0.15, h * 0.05), w, Math.max(0.3, h * 0.1)); break;
    default: ctx.rect(x, y, w, h);
  }
}

// Text drawn before its web font has loaded uses a fallback; redraw once the font is ready.
const fontRequests = new Set<string>();
function requestFont(l: Layer) {
  if (!l.font || typeof document === 'undefined' || !document.fonts) return;
  const key = `${l.italic ? 'italic ' : ''}${l.bold ? 'bold ' : ''}40px "${l.font}"`;
  if (fontRequests.has(key)) return;
  fontRequests.add(key);
  document.fonts.load(key).then(() => imgListeners.forEach((f) => f()), () => undefined);
}

export function drawLayer(ctx: CanvasRenderingContext2D, l: Layer) {
  ctx.save();
  ctx.translate(l.x, l.y);
  ctx.rotate((l.rot * Math.PI) / 180);
  if (l.flipX) ctx.scale(-1, 1);
  ctx.globalAlpha *= l.opacity;
  if (l.kind === 'image' && l.src) {
    const img = getImage(l.src);
    if (img) drawImageLayer(ctx, l, img);
  } else if (l.kind === 'text') {
    const size = l.size || 6;
    requestFont(l);
    ctx.font = fontString(l, size);
    ctx.letterSpacing = `${(l.letterSpacing || 0) * size}px`;
    ctx.textBaseline = 'middle';
    const align = l.align || 'center';
    ctx.textAlign = align;
    const lines = (l.text || '').split('\n');
    const lh = size * lineHeightOf(l);
    const ax = align === 'left' ? -l.w / 2 : align === 'right' ? l.w / 2 : 0;
    const fill = l.grad && l.grad.stops.length >= 2 ? gradientStyle(ctx, l.grad, l.w, l.h) : null;
    lines.forEach((ln, i) => {
      const yy = -((lines.length - 1) * lh) / 2 + i * lh;
      if (l.outline) {
        ctx.lineWidth = l.outline; ctx.lineJoin = 'round'; ctx.strokeStyle = l.stroke || '#000';
        ctx.setLineDash(l.dashed ? [l.outline * 3, l.outline * 2] : []);
        ctx.strokeText(ln, ax, yy);
      }
      ctx.fillStyle = fill || l.color || '#fff';
      ctx.fillText(ln, ax, yy);
    });
    ctx.letterSpacing = '0px';
  } else if (l.kind === 'shape') {
    shapePath(ctx, l.shape || 'rect', l.w, l.h);
    if (l.grad && l.grad.stops.length >= 2) { ctx.fillStyle = gradientStyle(ctx, l.grad, l.w, l.h); ctx.fill(); }
    else if (l.fill && l.fill !== 'none') { ctx.fillStyle = l.fill; ctx.fill(); }
    if (l.strokeW && l.strokeW > 0) {
      ctx.lineWidth = l.strokeW; ctx.strokeStyle = l.stroke || '#000'; ctx.lineJoin = 'round';
      ctx.setLineDash(l.dashed ? [l.strokeW * 4, l.strokeW * 3] : []);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  ctx.restore();
}

export function layerCorners(l: Layer) {
  const c = Math.cos((l.rot * Math.PI) / 180), s = Math.sin((l.rot * Math.PI) / 180);
  const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
    const x = (a * l.w) / 2, y = (b * l.h) / 2;
    return { x: l.x + x * c - y * s, y: l.y + x * s + y * c };
  });
  return pts;
}
export function layerHit(l: Layer, px: number, py: number, pad = 0) {
  const c = Math.cos((-l.rot * Math.PI) / 180), s = Math.sin((-l.rot * Math.PI) / 180);
  const dx = px - l.x, dy = py - l.y;
  const x = dx * c - dy * s, y = dx * s + dy * c;
  return Math.abs(x) <= l.w / 2 + pad && Math.abs(y) <= l.h / 2 + pad;
}

// ------------------------------------------------------------------ layout drawing
export function piecePath(ctx: CanvasRenderingContext2D, p: PlacedPiece) {
  ctx.beginPath();
  p.poly.forEach((pt, i) => (i ? ctx.lineTo(p.ox + pt.x, p.oy + pt.y) : ctx.moveTo(p.ox + pt.x, p.oy + pt.y)));
  ctx.closePath();
}

export interface DrawOpts {
  atlas?: boolean;
  scale: number; // px per cm
  unit: Unit;
  theme: 'dark' | 'light';
  selectedId?: string | null;
  hoverRole?: string | null;
}

export function fabricFill(ctx: CanvasRenderingContext2D, s: Settings, p: PlacedPiece, labelColor?: string) {
  if (p.role === 'label') return labelColor || '#f4f1ea';
  if (s.colorMode === 'gradient') {
    const a = (s.gradAngle * Math.PI) / 180;
    const cx = p.ox + p.w / 2, cy = p.oy + p.h / 2;
    const dx = Math.cos(a) * 0.5, dy = Math.sin(a) * 0.5; // 90deg -> top to bottom
    const L = Math.max(p.w, p.h);
    const g = ctx.createLinearGradient(cx - dx * L, cy - dy * L, cx + dx * L, cy + dy * L);
    g.addColorStop(0, s.fabricColor); g.addColorStop(1, s.color2);
    return g;
  }
  return s.fabricColor;
}

export function drawLayout(ctx: CanvasRenderingContext2D, layout: Layout, s: Settings, layers: Layer[], o: DrawOpts) {
  const px = 1 / o.scale;
  const wash = washCanvas(s.wash);
  const list = layers.filter((l) => l.visible && l.side === layout.side).reverse(); // bottom of list drawn first
  const wrapL = list.filter((l) => l.wrap);
  const normal = list.filter((l) => !l.wrap);
  for (const p of layout.pieces) {
    const fill = fabricFill(ctx, s, p, s.labelColor);
    ctx.save();
    if (o.atlas) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = typeof fill === 'string' ? fill : s.fabricColor;
      piecePath(ctx, p); ctx.stroke();
    }
    piecePath(ctx, p);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.clip();
    if (wash && p.role !== 'label') ctx.drawImage(wash, layout.x, layout.y, layout.w, layout.h);
    const pb = { x0: p.ox, y0: p.oy, x1: p.ox + p.w, y1: p.oy + p.h };
    for (const l of normal) {
      const r = Math.hypot(l.w, l.h) / 2;
      if (l.x + r < pb.x0 || l.x - r > pb.x1 || l.y + r < pb.y0 || l.y - r > pb.y1) continue;
      drawLayer(ctx, l);
    }
    ctx.restore();
    if (o.atlas) continue;
    // outline
    piecePath(ctx, p);
    ctx.lineWidth = 1.3 * px;
    ctx.strokeStyle = o.theme === 'dark' ? 'rgba(255,255,255,0.32)' : 'rgba(0,0,0,0.35)';
    ctx.stroke();
    // centre mark
    if (s.markings && p.role !== 'label' && p.h > 4) {
      ctx.save();
      ctx.setLineDash([5 * px, 5 * px]);
      ctx.lineWidth = 1 * px;
      ctx.strokeStyle = 'rgba(255,255,255,0.34)';
      ctx.beginPath();
      const horizontal = p.w > p.h * 2.5;
      if (horizontal) { ctx.moveTo(p.ox + p.w / 2, p.oy - 2 * px); ctx.lineTo(p.ox + p.w / 2, p.oy + p.h + 2 * px); }
      else { ctx.moveTo(p.ox + p.w / 2, p.oy + 2 * px); ctx.lineTo(p.ox + p.w / 2, p.oy + p.h - 2 * px); }
      ctx.stroke();
      ctx.restore();
    }
  }
  if (wrapL.length) {
    // wrapped layers are clipped to the union of all pieces, so they run across the seams
    const u = new Path2D();
    for (const p of layout.pieces) {
      u.moveTo(p.ox + p.poly[0].x, p.oy + p.poly[0].y);
      for (let i = 1; i < p.poly.length; i++) u.lineTo(p.ox + p.poly[i].x, p.oy + p.poly[i].y);
      u.closePath();
    }
    ctx.save();
    ctx.clip(u);
    for (const l of wrapL) drawLayer(ctx, l);
    ctx.restore();
  }
  if (o.atlas) return;
  // labels
  const dark = o.theme === 'dark';
  for (const p of layout.pieces) {
    if (p.labelPos === 'none') continue;
    const cx = p.ox + p.w / 2;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const showSub = p.role === 'front' || p.role === 'back';
    const sub = `${fmtUnit(p.w, o.unit)} × ${fmtUnit(p.h, o.unit)} ${o.unit} · cut ${p.cut}`;
    ctx.fillStyle = dark ? '#e6ebe8' : '#1d2421';
    ctx.font = `600 ${13 * px}px Inter, system-ui, sans-serif`;
    if (p.labelPos === 'below') {
      ctx.fillText(p.name, cx, p.oy + p.h + 18 * px);
      if (showSub) { ctx.fillStyle = dark ? '#8f9a95' : '#66716c'; ctx.font = `${11.5 * px}px Inter, system-ui, sans-serif`; ctx.fillText(sub, cx, p.oy + p.h + 34 * px); }
    } else {
      if (showSub) {
        ctx.fillText(p.name, cx, p.oy - 22 * px);
        ctx.fillStyle = dark ? '#8f9a95' : '#66716c'; ctx.font = `${11.5 * px}px Inter, system-ui, sans-serif`; ctx.fillText(sub, cx, p.oy - 7 * px);
      } else ctx.fillText(p.name, cx, p.oy - 9 * px);
    }
  }
}

// ------------------------------------------------------------------ atlas
export function renderAtlas(layout: Layout, s: Settings, layers: Layer[], pxPerCm: number, canvas?: HTMLCanvasElement) {
  const W = Math.ceil(layout.w * pxPerCm), H = Math.ceil(layout.h * pxPerCm);
  const c = canvas || document.createElement('canvas');
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const ctx = c.getContext('2d')!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.setTransform(pxPerCm, 0, 0, pxPerCm, -layout.x * pxPerCm, -layout.y * pxPerCm);
  drawLayout(ctx, layout, s, layers, { atlas: true, scale: pxPerCm, unit: 'cm', theme: 'dark' });
  return c;
}
export function atlasScale(layout: Layout, max = 2048) {
  return Math.min(20, max / Math.max(layout.w, layout.h));
}

export { bbox };
