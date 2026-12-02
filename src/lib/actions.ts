import JSZip from 'jszip';
import ImageTracer from 'imagetracerjs';
import { jsPDF } from 'jspdf';
import { Doc, FACTORY, Layer, ShapeKind } from './types';
import { getState, newId, replaceDoc, setDoc, setUI, toast, updateLayer } from './store';
import { getPattern, layoutFor, Layout, PlacedPiece, pieceAt } from './garments';
import { drawLayer, drawLayout, fmtUnit, getImage, loadImage, lum, piecePath, renderAtlas, textBox } from './draw';
import { drawBackdrop } from './backdrop';
import type { Scene3D } from './scene3d';

export const sceneRef: { current: Scene3D | null } = { current: null };

// ------------------------------------------------------------------ helpers
export function download(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
export const canvasBlob = (c: HTMLCanvasElement, type = 'image/png', q = 0.92) =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Encoding failed'))), type, q));

function pickFile(accept: string): Promise<File | null> {
  return new Promise((res) => {
    const i = document.createElement('input');
    i.type = 'file'; i.accept = accept; i.style.display = 'none';
    i.onchange = () => { res(i.files?.[0] || null); i.remove(); };
    i.oncancel = () => { res(null); i.remove(); };
    document.body.appendChild(i);
    i.click();
  });
}
const readDataURL = (f: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.onerror = rej; r.readAsDataURL(f); });

function targetPiece(side = getState().doc.side): PlacedPiece {
  const d = getState().doc;
  const L = layoutFor(getPattern(d.garmentId), side);
  const sel = getState().ui.selectedId;
  void sel;
  return L.pieces.find((p) => p.role === 'front') || L.pieces[0];
}

function stagger() {
  const d = getState().doc;
  return (d.layers.filter((l) => l.side === d.side).length % 4) * 2.2;
}

function pushLayer(l: Layer) {
  setDoc((d) => ({ ...d, layers: [l, ...d.layers] }));
  setUI({ selectedId: l.id });
}

// ------------------------------------------------------------------ layers
export async function addImageFromFile(f: Blob, name = 'Image', at?: { x: number; y: number }) {
  if (!f.type.startsWith('image/')) { toast('That file is not an image', 'err'); return; }
  const src = await readDataURL(f);
  const img = await loadImage(src);
  const p = targetPiece();
  const side = getState().doc.side;
  const ratio = img.naturalWidth / img.naturalHeight;
  let w = Math.min(26, p.w * 0.45), h = w / ratio;
  if (h > p.h * 0.5) { h = p.h * 0.5; w = h * ratio; }
  pushLayer({
    id: newId(), kind: 'image', name: name.replace(/\.[^.]+$/, '') || 'Image', side, visible: true, rot: 0, opacity: 1, src,
    x: at?.x ?? p.ox + p.w / 2, y: at?.y ?? p.oy + p.h * 0.33 + stagger(), w, h,
  });
  toast('Image added');
}
export async function addImage() {
  const f = await pickFile('image/png,image/jpeg,image/webp,image/svg+xml,image/gif');
  if (f) await addImageFromFile(f, f.name);
}
export function addText(text = 'Your text') {
  const d = getState().doc;
  const p = targetPiece();
  const l: Layer = {
    id: newId(), kind: 'text', name: text, side: d.side, visible: true, rot: 0, opacity: 1, text, font: 'Inter', size: 6, bold: true,
    color: lum(d.settings.fabricColor) > 0.6 ? '#111111' : '#ffffff', align: 'center', x: p.ox + p.w / 2, y: p.oy + p.h * 0.6 + stagger(), w: 10, h: 7,
  };
  const b = textBox(l);
  l.w = b.w; l.h = b.h;
  pushLayer(l);
}
export function addShape(kind: ShapeKind) {
  const d = getState().doc;
  const p = targetPiece();
  pushLayer({
    id: newId(), kind: 'shape', name: kind[0].toUpperCase() + kind.slice(1), side: d.side, visible: true, rot: 0, opacity: 1, shape: kind,
    fill: lum(d.settings.fabricColor) > 0.6 ? '#111111' : '#ffffff', stroke: '#000000', strokeW: 0,
    x: p.ox + p.w / 2, y: p.oy + p.h * 0.5 + stagger(), w: kind === 'line' ? 18 : 12, h: kind === 'line' ? 1 : 12,
  });
}
// ------------------------------------------------------------------ placement presets
export interface PlacePreset { id: string; label: string; side: 'outside' | 'inside'; role: string; fx: number; fy: number }
/** Positions relative to a garment piece (fx/fy are 0..1 across the piece). */
export const PLACE_PRESETS: PlacePreset[] = [
  { id: 'chest', label: 'Chest', side: 'outside', role: 'front', fx: 0.5, fy: 0.22 },
  { id: 'leftChest', label: 'Left chest logo', side: 'outside', role: 'front', fx: 0.72, fy: 0.2 },
  { id: 'frontBottom', label: 'Front bottom', side: 'outside', role: 'front', fx: 0.5, fy: 0.86 },
  { id: 'back', label: 'Back', side: 'outside', role: 'back', fx: 0.5, fy: 0.3 },
  { id: 'backNeck', label: 'Back neck', side: 'outside', role: 'ribB', fx: 0.5, fy: 0.5 },
  { id: 'rightSleeve', label: 'Right sleeve', side: 'outside', role: 'sleeveR', fx: 0.5, fy: 0.5 },
  { id: 'leftSleeve', label: 'Left sleeve', side: 'outside', role: 'sleeveL', fx: 0.5, fy: 0.5 },
  { id: 'label', label: 'Label', side: 'inside', role: 'back', fx: 0.5, fy: 0.05 },
  { id: 'printedLabel', label: 'Printed label', side: 'inside', role: 'back', fx: 0.5, fy: 0.85 },
];

export function placeLayer(id: string, presetId: string) {
  const d = getState().doc;
  const pr = PLACE_PRESETS.find((x) => x.id === presetId);
  if (!pr) return;
  const lay = layoutFor(getPattern(d.garmentId), pr.side);
  const p = lay.pieces.find((x) => x.role === pr.role) || lay.pieces[0];
  updateLayer(id, { side: pr.side, x: p.ox + pr.fx * p.w, y: p.oy + pr.fy * p.h }, 'place:' + id);
  setDoc((x) => ({ ...x, side: pr.side }));
}

// ------------------------------------------------------------------ image tools
/** Crops away fully transparent edges of an image layer. */
export function trimEmpty(id: string) {
  const l = getState().doc.layers.find((x) => x.id === id);
  if (!l || l.kind !== 'image' || !l.src) return;
  const img = getImage(l.src);
  if (!img) return;
  const w = img.naturalWidth, h = img.naturalHeight;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  const data = g.getImageData(0, 0, w, h).data;
  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 8) {
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) { toast('Nothing to trim: the image is fully transparent', 'err'); return; }
  const crop = { l: minX / w, r: (w - 1 - maxX) / w, t: minY / h, b: (h - 1 - maxY) / h };
  updateLayer(id, { crop }, 'crop:' + id);
}

// ------------------------------------------------------------------ vectorize / upscale
const svgUrl = (svg: string) => 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg)));

/** Traces an image layer to flat colour regions (SVG), then re-renders it from that SVG. */
export async function vectorizeLayer(id: string) {
  const l = getState().doc.layers.find((x) => x.id === id);
  if (!l || l.kind !== 'image' || !l.src) return;
  const base = l.base || l.src;
  try {
    const img = await loadImage(base);
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    const k = Math.min(1, 1200 / Math.max(iw, ih));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(iw * k)); c.height = Math.max(1, Math.round(ih * k));
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(img, 0, 0, c.width, c.height);
    const data = g.getImageData(0, 0, c.width, c.height);
    const svg = ImageTracer.imagedataToSVG(data, { numberofcolors: 8, colorsampling: 2, ltres: 1, qtres: 1, pathomit: 8, roundcoords: 1, scale: 1 });
    const url = svgUrl(svg);
    await loadImage(url);
    updateLayer(id, { src: url, base, vector: true }, 'vec:' + id);
    toast('Vectorized: traced to flat colour areas');
  } catch {
    toast('Could not vectorize this image', 'err');
  }
}

/** Resamples an image layer to a larger bitmap (step-down, high quality). Not an AI upscaler. */
export async function upscaleLayer(id: string, factor: 2 | 4) {
  const l = getState().doc.layers.find((x) => x.id === id);
  if (!l || l.kind !== 'image' || !l.src) return;
  const base = l.base || l.src;
  try {
    const img = await loadImage(base);
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    const k = Math.min(factor, 4096 / Math.max(iw, ih));
    let cur = document.createElement('canvas');
    cur.width = iw; cur.height = ih;
    cur.getContext('2d')!.drawImage(img, 0, 0);
    // step up in 2x stages for smoother enlargement
    let scale = 1;
    while (scale * 2 <= k + 1e-6) {
      const n = document.createElement('canvas');
      n.width = cur.width * 2; n.height = cur.height * 2;
      const ng = n.getContext('2d')!;
      ng.imageSmoothingEnabled = true; ng.imageSmoothingQuality = 'high';
      ng.drawImage(cur, 0, 0, n.width, n.height);
      cur = n; scale *= 2;
    }
    const url = cur.toDataURL('image/png');
    await loadImage(url);
    updateLayer(id, { src: url, base, upscale: scale }, 'up:' + id);
    toast(`Upscaled to ${cur.width} × ${cur.height} px`);
  } catch {
    toast('Could not upscale this image', 'err');
  }
}

/** Removes vectorize/upscale and returns the image to its original pixels. */
export function restoreOriginal(id: string) {
  const l = getState().doc.layers.find((x) => x.id === id);
  if (!l || !l.base) return;
  updateLayer(id, { src: l.base, base: undefined, vector: false, upscale: 1 }, 'restore:' + id);
}

/** Rotates a layer by a quarter turn (degrees, kept in -180..180). */
export function rotateLayerBy(id: string, deg: number) {
  const l = getState().doc.layers.find((x) => x.id === id);
  if (!l) return;
  let r = ((l.rot + deg + 180) % 360 + 360) % 360 - 180;
  updateLayer(id, { rot: r }, 'rot:' + id);
}

/** Aligns a layer to the edges or centre of the garment piece it sits on. */
export function alignLayer(id: string, how: 'left' | 'hcenter' | 'right' | 'top' | 'vcenter' | 'bottom') {
  const d = getState().doc;
  const l = d.layers.find((x) => x.id === id);
  if (!l) return;
  const lay = layoutFor(getPattern(d.garmentId), l.side);
  const pc = pieceAt(lay, l.x, l.y);
  const p = pc || lay.pieces[0];
  if (!p) return;
  const hw = l.w / 2, hh = l.h / 2;
  const p2: Partial<Layer> = {};
  if (how === 'left') p2.x = p.ox + hw;
  if (how === 'right') p2.x = p.ox + p.w - hw;
  if (how === 'hcenter') p2.x = p.ox + p.w / 2;
  if (how === 'top') p2.y = p.oy + hh;
  if (how === 'bottom') p2.y = p.oy + p.h - hh;
  if (how === 'vcenter') p2.y = p.oy + p.h / 2;
  updateLayer(id, p2, 'align:' + id + how);
}

export function resetCrop(id: string) {
  updateLayer(id, { crop: null }, 'crop:' + id);
}

export function deleteLayer(id: string) {
  setDoc((d) => ({ ...d, layers: d.layers.filter((l) => l.id !== id) }));
  if (getState().ui.selectedId === id) setUI({ selectedId: null });
}
export function duplicateLayer(id: string) {
  const l = getState().doc.layers.find((x) => x.id === id);
  if (!l) return;
  const c = { ...l, id: newId(), x: l.x + 2.5, y: l.y + 2.5, name: l.name };
  setDoc((d) => ({ ...d, layers: [c, ...d.layers] }));
  setUI({ selectedId: c.id });
}
export function reorderLayer(from: number, to: number) {
  setDoc((d) => {
    const a = [...d.layers];
    const [m] = a.splice(from, 1);
    a.splice(to, 0, m);
    return { ...d, layers: a };
  });
}
export function moveLayerBy(id: string, delta: number) {
  const d = getState().doc;
  const i = d.layers.findIndex((l) => l.id === id);
  const j = Math.max(0, Math.min(d.layers.length - 1, i + delta));
  if (i >= 0 && i !== j) reorderLayer(i, j);
}
export function refreshTextBox(id: string) {
  const l = getState().doc.layers.find((x) => x.id === id);
  if (!l || l.kind !== 'text') return;
  const b = textBox(l);
  updateLayer(id, { w: b.w, h: b.h }, 'tb:' + id);
}

// ------------------------------------------------------------------ project files
export function saveProject() {
  const d = getState().doc;
  const blob = new Blob([JSON.stringify({ app: 'BlankBuilder', version: 3, doc: d }, null, 1)], { type: 'application/json' });
  download(blob, `blankbuilder-${d.garmentId}.json`);
  toast('Project saved');
}
export async function openProject() {
  const f = await pickFile('.json,application/json');
  if (!f) return;
  try {
    const j = JSON.parse(await f.text());
    const d = (j.doc || j) as Doc;
    if (!d.garmentId || !Array.isArray(d.layers)) throw new Error('bad');
    getPattern(d.garmentId);
    replaceDoc({ ...d, settings: { ...FACTORY, ...d.settings } });
    toast('Project opened');
  } catch { toast('Could not read that project file', 'err'); }
}

// ------------------------------------------------------------------ composition
function composite(w: number, h: number, transparent: boolean, scene: Scene3D) {
  const gl = scene.renderSize(w, h);
  if (transparent) return gl;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  drawBackdrop(g, w, h, getState().doc.settings);
  g.drawImage(gl, 0, 0);
  return c;
}

function needScene() {
  const s = sceneRef.current;
  if (!s) { toast('3D view is not ready yet — switch to Split or 3D view', 'err'); return null; }
  return s;
}
const tick = () => new Promise((r) => setTimeout(r, 30));
async function busy<T>(msg: string, fn: () => Promise<T>) {
  setUI({ progress: msg });
  await tick();
  try { return await fn(); }
  catch (e) { console.error(e); toast('Export failed: ' + (e as Error).message, 'err'); }
  finally { setUI({ progress: null }); }
}

export function snapshot3D() {
  const s = needScene();
  if (!s) return;
  return busy('Capturing 3D snapshot…', async () => {
    const a = s.size.w / s.size.h;
    const h = 2200, w = Math.round(h * a);
    const c = composite(w, h, false, s);
    download(await canvasBlob(c), `blankbuilder-snapshot-${getState().doc.garmentId}.png`);
    toast('3D snapshot saved');
  });
}

export interface CatalogOpts { views: ('front' | 'back' | 'side')[]; ratio: '1:1' | '4:5' | '3:2'; size: number; format: 'png' | 'jpeg' | 'webp'; transparent: boolean }
export function catalogRender(o: CatalogOpts) {
  const s = needScene();
  if (!s) return;
  return busy('Rendering catalog images…', async () => {
    const [rw, rh] = o.ratio.split(':').map(Number);
    const w = rw >= rh ? o.size : Math.round((o.size * rw) / rh);
    const h = rw >= rh ? Math.round((o.size * rh) / rw) : o.size;
    const max = Math.min(4096, s.renderer.capabilities.maxTextureSize);
    const k = Math.min(1, max / Math.max(w, h));
    const W = Math.round(w * k), H = Math.round(h * k);
    const az0 = s.azimuth();
    const mime = 'image/' + o.format;
    const files: { name: string; blob: Blob }[] = [];
    for (const v of o.views) {
      s.setAzimuth(v === 'front' ? 0 : v === 'back' ? Math.PI : Math.PI / 2);
      const c = composite(W, H, o.transparent && o.format !== 'jpeg', s);
      files.push({ name: `${getState().doc.garmentId}-${v}.${o.format === 'jpeg' ? 'jpg' : o.format}`, blob: await canvasBlob(c, mime, 0.93) });
      await tick();
    }
    s.setAzimuth(az0);
    if (files.length === 1) download(files[0].blob, 'blankbuilder-' + files[0].name);
    else {
      const z = new JSZip();
      files.forEach((f) => z.file(f.name, f.blob));
      download(await z.generateAsync({ type: 'blob' }), 'blankbuilder-catalog.zip');
    }
    toast(`Rendered ${files.length} image${files.length > 1 ? 's' : ''}`);
  });
}

// ------------------------------------------------------------------ pattern exports
function layoutsOf(d: Doc) {
  const pat = getPattern(d.garmentId);
  return { pat, out: layoutFor(pat, 'outside'), inn: layoutFor(pat, 'inside') };
}
function singlePieceLayout(p: PlacedPiece, side: 'outside' | 'inside', bleed: number): Layout {
  return { side, pieces: [p], x: p.ox - bleed, y: p.oy - bleed, w: p.w + bleed * 2, h: p.h + bleed * 2 };
}

export function exportPieces(kind: 'print' | 'sublimation') {
  return busy(kind === 'print' ? 'Building print files…' : 'Building sublimation panels…', async () => {
    const d = getState().doc;
    const { out, inn } = layoutsOf(d);
    const zip = new JSZip();
    const ppc = kind === 'print' ? 50 : 40; // ~127 / 100 dpi
    for (const L of [out, inn]) {
      for (const p of L.pieces) {
        if (p.role === 'label' && kind === 'print') continue;
        const layers = d.layers.filter((l) => l.side === L.side && l.visible);
        if (kind === 'print' && !layers.length) continue;
        let c: HTMLCanvasElement;
        if (kind === 'sublimation') {
          c = renderAtlas(singlePieceLayout(p, L.side, 1), d.settings, d.layers, ppc);
        } else {
          const bleed = 0.5;
          c = document.createElement('canvas');
          c.width = Math.ceil((p.w + bleed * 2) * ppc); c.height = Math.ceil((p.h + bleed * 2) * ppc);
          const g = c.getContext('2d')!;
          g.setTransform(ppc, 0, 0, ppc, -(p.ox - bleed) * ppc, -(p.oy - bleed) * ppc);
          g.save();
          piecePath(g, p); g.clip();
          [...layers].reverse().forEach((l) => drawLayer(g, l));
          g.restore();
        }
        zip.file(`${L.side}/${p.name.replace(/[^\w·\- ]+/g, '').replace(/\s+/g, '_')}_${fmtUnit(p.w, 'cm')}x${fmtUnit(p.h, 'cm')}cm.png`, await canvasBlob(c));
      }
    }
    zip.file('README.txt', `BlankBuilder ${kind} export\nGarment: ${getPattern(d.garmentId).garment.name} ${getPattern(d.garmentId).garment.sub}\nResolution: ${ppc} px/cm (~${Math.round(ppc * 2.54)} dpi)\n1 cm bleed on every panel.\n`);
    download(await zip.generateAsync({ type: 'blob' }), `blankbuilder-${kind}-${d.garmentId}.zip`);
    toast('Export ready');
  });
}

export function exportSVG() {
  const d = getState().doc;
  const { out, inn } = layoutsOf(d);
  const build = (L: Layout) => {
    const body = L.pieces.map((p) => {
      const pts = p.poly.map((q) => `${(p.ox + q.x - L.x).toFixed(2)},${(p.oy + q.y - L.y).toFixed(2)}`).join(' ');
      return `<polygon points="${pts}" fill="none" stroke="#e11" stroke-width="0.1"/><text x="${(p.ox + p.w / 2 - L.x).toFixed(1)}" y="${(p.oy + p.h / 2 - L.y).toFixed(1)}" font-size="1.6" text-anchor="middle" font-family="Arial">${p.name}</text>`;
    }).join('\n');
    return `<g>${body}</g>`;
  };
  const svg = (L: Layout) => `<svg xmlns="http://www.w3.org/2000/svg" width="${L.w}cm" height="${L.h}cm" viewBox="0 0 ${L.w} ${L.h}">${build(L)}</svg>`;
  const z = new JSZip();
  z.file('pattern-outside.svg', svg(out));
  z.file('pattern-inside.svg', svg(inn));
  z.generateAsync({ type: 'blob' }).then((b) => { download(b, `blankbuilder-pattern-${d.garmentId}.zip`); toast('Vector pattern exported'); });
}

export function exportGLB() {
  const s = needScene();
  if (!s) return;
  return busy('Exporting 3D model…', async () => {
    download(await s.exportGLB(), `blankbuilder-${getState().doc.garmentId}.glb`);
    toast('GLB model exported');
  });
}

function layoutPreview(L: Layout, d: Doc, ppc: number) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(L.w * ppc); c.height = Math.ceil(L.h * ppc);
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height);
  g.setTransform(ppc, 0, 0, ppc, -L.x * ppc, -L.y * ppc);
  drawLayout(g, L, d.settings, d.layers, { scale: ppc, unit: 'cm', theme: 'light' });
  return c;
}

export function exportTechPack() {
  return busy('Building tech pack…', async () => {
    const d = getState().doc;
    const { pat, out, inn } = layoutsOf(d);
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const M = 14;
    doc.setFillColor(31, 34, 33); doc.rect(0, 0, 210, 26, 'F');
    doc.setTextColor(255); doc.setFont('helvetica', 'bold'); doc.setFontSize(18);
    doc.text('BlankBuilder', M, 16);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
    doc.text('Tech pack · ' + new Date().toLocaleDateString(), 196, 16, { align: 'right' });
    doc.setTextColor(30); doc.setFont('helvetica', 'bold'); doc.setFontSize(15);
    doc.text(`${pat.garment.name} — ${pat.garment.sub}`, M, 38);
    const s = d.settings;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
    const rows: [string, string][] = [
      ['Fabric colour', s.colorMode === 'gradient' ? `${s.fabricColor} → ${s.color2}` : s.fabricColor],
      ['Material', s.material], ['Wash', s.wash], ['Knit size', '×' + s.knit], ['Neck label', s.neckLabel ? s.labelShape : 'No'],
      ['Pieces (outside)', String(out.pieces.length)], ['Artwork layers', String(d.layers.length)],
    ];
    rows.forEach(([k, v], i) => { doc.setTextColor(110); doc.text(k, M, 47 + i * 6); doc.setTextColor(30); doc.text(v, M + 38, 47 + i * 6); });
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(s.fabricColor.slice(i, i + 2), 16));
    doc.setFillColor(r, g, b); doc.roundedRect(150, 42, 46, 22, 3, 3, 'F');
    // 3D views
    const sc = sceneRef.current;
    let y = 92;
    if (sc) {
      const az0 = sc.azimuth();
      const imgs: string[] = [];
      for (const az of [0, Math.PI]) { sc.setAzimuth(az); imgs.push(composite(600, 760, false, sc).toDataURL('image/jpeg', 0.9)); }
      sc.setAzimuth(az0);
      doc.addImage(imgs[0], 'JPEG', M, y, 86, 109);
      doc.addImage(imgs[1], 'JPEG', M + 92, y, 86, 109);
      y += 118;
    }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(30);
    doc.text('Pattern pieces', M, y);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
    out.pieces.forEach((p, i) => { doc.text(`${p.name}`, M, y + 6 + i * 5); doc.text(`${fmtUnit(p.w, 'cm')} × ${fmtUnit(p.h, 'cm')} cm   cut ${p.cut}`, M + 60, y + 6 + i * 5); });
    const addLayout = (L: Layout, title: string) => {
      doc.addPage();
      doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor(30);
      doc.text(title, M, 18);
      const c = layoutPreview(L, d, 14);
      const w = 182, h = Math.min(220, (w * c.height) / c.width);
      const ww = (h * c.width) / c.height;
      doc.addImage(c.toDataURL('image/jpeg', 0.9), 'JPEG', M, 24, Math.min(w, ww), h);
    };
    addLayout(out, 'Sewing pattern — outside');
    addLayout(inn, 'Sewing pattern — inside');
    doc.addPage();
    doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text('Artwork', M, 18);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
    let yy = 28;
    for (const l of d.layers) {
      if (yy > 270) break;
      const img = l.kind === 'image' && l.src ? getImage(l.src) : null;
      if (img) { try { const c = document.createElement('canvas'); c.width = 80; c.height = 80; const g = c.getContext('2d')!; g.fillStyle = '#888'; g.fillRect(0, 0, 80, 80); const sc2 = Math.min(76 / img.naturalWidth, 76 / img.naturalHeight); g.drawImage(img, 40 - (img.naturalWidth * sc2) / 2, 40 - (img.naturalHeight * sc2) / 2, img.naturalWidth * sc2, img.naturalHeight * sc2); doc.addImage(c.toDataURL('image/jpeg', 0.8), 'JPEG', M, yy - 4, 12, 12); } catch { /* ignore */ } }
      doc.text(`${l.name}  (${l.kind}, ${l.side})`, M + 16, yy);
      doc.setTextColor(120);
      doc.text(`${l.w.toFixed(1)} × ${l.h.toFixed(1)} cm · rot ${Math.round(l.rot)}° · opacity ${Math.round(l.opacity * 100)}%`, M + 16, yy + 4.5);
      doc.setTextColor(30);
      yy += 15;
    }
    doc.save(`blankbuilder-techpack-${d.garmentId}.pdf`);
    toast('Tech pack PDF saved');
  });
}

export function exportTurntable() {
  const s = needScene();
  if (!s) return;
  if (typeof MediaRecorder === 'undefined') { toast('Video recording is not supported in this browser', 'err'); return; }
  return busy('Recording 360° video…', async () => {
    const W = 720, H = Math.round((720 * s.size.h) / s.size.w / 2) * 2;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d')!;
    const stream = c.captureStream(30);
    const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find((m) => MediaRecorder.isTypeSupported(m)) || '';
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 6_000_000 } : undefined);
    const chunks: BlobPart[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const done = new Promise<void>((res) => { rec.onstop = () => res(); });
    const az0 = s.azimuth();
    const prev = { ...s.size };
    const pr = s.renderer.getPixelRatio();
    s.renderer.setPixelRatio(1); s.renderer.setSize(W, H, false); s.camera.aspect = W / H; s.camera.updateProjectionMatrix();
    const bd = document.createElement('canvas'); bd.width = W; bd.height = H;
    drawBackdrop(bd.getContext('2d')!, W, H, getState().doc.settings);
    rec.start();
    const dur = 6000, t0 = performance.now();
    await new Promise<void>((res) => {
      const step = () => {
        const k = Math.min(1, (performance.now() - t0) / dur);
        s.setAzimuth(az0 + k * Math.PI * 2);
        s.renderer.render(s.scene, s.camera);
        g.drawImage(bd, 0, 0);
        g.drawImage(s.canvas, 0, 0, W, H);
        if (k < 1) requestAnimationFrame(step); else res();
      };
      step();
    });
    rec.stop();
    await done;
    s.renderer.setPixelRatio(pr); s.renderer.setSize(prev.w, prev.h, false); s.camera.aspect = prev.w / prev.h; s.camera.updateProjectionMatrix();
    s.setAzimuth(az0);
    download(new Blob(chunks, { type: mime || 'video/webm' }), `blankbuilder-360-${getState().doc.garmentId}.${mime.includes('mp4') ? 'mp4' : 'webm'}`);
    toast('360° video saved');
  });
}
