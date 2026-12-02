// 3D garment thumbnails for the "Choose a garment" picker.
// One hidden Scene3D renders each garment from the front with the app's own pattern texture and no artwork,
// so the cards show the same 3D model the preview uses. Results are cached per garment id.
import { Scene3D } from './scene3d';
import { getGarment, getPattern, layoutFor } from './garments';
import { FACTORY, Settings } from './types';
import { atlasScale, renderAtlas } from './draw';
import { drawBackdrop } from './backdrop';

const W = 480, H = 360;
const cache = new Map<string, Promise<string>>();
let scene: Scene3D | null = null;
let chain: Promise<unknown> = Promise.resolve();

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

function ensureScene(): Scene3D {
  if (!scene) {
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    scene = new Scene3D(canvas);
    scene.resize(W, H);
  }
  return scene;
}

async function render(id: string): Promise<string> {
  const s = ensureScene();
  const pat = getPattern(id);
  const lo = layoutFor(pat, 'outside'), li = layoutFor(pat, 'inside');
  const st: Settings = { ...FACTORY, fabricColor: '#f2f1ec', hanger: false, neckLabel: false };
  const out = renderAtlas(lo, st, [], atlasScale(lo, 1024));
  const inn = renderAtlas(li, st, [], atlasScale(li, 1024));
  s.setGarment(id, 'realistic');
  s.setAtlas(out, inn, st);
  s.frame(pat);
  s.initCamera();
  // realistic GLB models load asynchronously: wait for this garment's own load (or give up after 10 s)
  if (getGarment(id).model) {
    for (let i = 0; i < 200 && s.loadedToken !== s.loadToken; i++) await tick(50);
    s.applySettings(st, false, 'high');
  }
  await tick(30);
  // same layering as the viewer: backdrop canvas underneath, transparent 3D render on top
  const g = s.renderSize(W, H);
  const out2 = document.createElement('canvas');
  out2.width = W; out2.height = H;
  const ctx = out2.getContext('2d')!;
  drawBackdrop(ctx, W, H, st);
  ctx.drawImage(g, 0, 0, W, H);
  return out2.toDataURL('image/jpeg', 0.9);
}

const done = new Map<string, string>();

/** Returns a cached JPEG data URL for the garment, rendering it in turn (one at a time). */
export function garmentThumb(id: string): Promise<string> {
  const hit = done.get(id);
  if (hit) return Promise.resolve(hit);
  let p = cache.get(id);
  if (!p) {
    p = chain = chain
      .then(() => render(id))
      .then((url) => { done.set(id, url); return url; })
      .catch((e) => { console.error('thumbnail failed', id, e); cache.delete(id); throw e; });
    cache.set(id, p);
  }
  return p;
}

/** Synchronous lookup for components that already rendered once. */
export const cachedThumb = (id: string): string | null => done.get(id) ?? null;

/** Dev/export helper: GLB of a catalogue garment built from its sewing pattern (our own geometry, no third-party mesh). */
export async function exportGarmentGLB(id: string): Promise<Blob> {
  const s = ensureScene();
  const pat = getPattern(id);
  const lo = layoutFor(pat, 'outside'), li = layoutFor(pat, 'inside');
  const st: Settings = { ...FACTORY, fabricColor: '#f2f1ec', hanger: false, neckLabel: false };
  s.setGarment(id, 'pattern');
  s.setAtlas(renderAtlas(lo, st, [], atlasScale(lo, 1024)), renderAtlas(li, st, [], atlasScale(li, 1024)), st);
  return s.exportGLB();
}
