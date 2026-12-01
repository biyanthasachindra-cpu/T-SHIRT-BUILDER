import * as THREE from 'three';
import { Layout, PanelDef, Pattern, Pt, bbox, pointInPoly, sleeveTop } from './garments';
import { fbm } from './draw';

export interface Part {
  name: string;
  role: string;
  base: Float32Array; // cm
  dir: Float32Array;
  fade: Float32Array;
  idx: Uint32Array;
  uvOut: Float32Array;
  uvIn: Float32Array | null;
  ao: Float32Array;
  flatten: boolean; // scale z in flat-lay mode
}

const sstep = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function segDist(px: number, py: number, a: Pt, b: Pt) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  let t = l2 ? ((px - a.x) * dx + (py - a.y) * dy) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  const cx = a.x + dx * t, cy = a.y + dy * t;
  return { d: Math.hypot(px - cx, py - cy), x: cx, y: cy };
}

// ---------------------------------------------------------------- panel point mapping
function seamDist(panel: PanelDef, lx: number, ly: number, onlySeam: boolean) {
  const p = panel.poly;
  let best = Infinity;
  for (let i = 0; i < p.length; i++) {
    if (onlySeam && !panel.seam[i]) continue;
    if (!onlySeam) {
      const a = p[i], b = p[(i + 1) % p.length];
      if (a.y >= panel.H - 0.01 && b.y >= panel.H - 0.01) continue; // hem is free
    }
    const d = segDist(lx, ly, p[i], p[(i + 1) % p.length]).d;
    if (d < best) best = d;
  }
  return best;
}
function profile(panel: PanelDef, pat: Pattern, lx: number, ly: number) {
  const d = seamDist(panel, lx, ly, true);
  const t = Math.min(1, d / pat.kd);
  return pat.depth * Math.sqrt(1 - (1 - t) * (1 - t)) * 0.5 + 0.0;
}
export function panelPoint(pat: Pattern, back: boolean, lx: number, ly: number): THREE.Vector3 {
  const P = back ? pat.back : pat.front;
  const z = profile(P, pat, lx, ly);
  return new THREE.Vector3(back ? P.W / 2 - lx : lx - P.W / 2, -ly, back ? -z : z);
}

export function placement(layout: Layout) {
  const m = new Map<string, Layout['pieces'][number]>();
  layout.pieces.forEach((p) => m.set(p.role, p));
  return (role: string, lx: number, ly: number, mirrorW?: number): [number, number] => {
    const p = m.get(role);
    if (!p) return [0, 0];
    const x = mirrorW !== undefined ? mirrorW - lx : lx;
    return [(p.ox + x - layout.x) / layout.w, 1 - (p.oy + ly - layout.y) / layout.h];
  };
}

// ---------------------------------------------------------------- panel
function buildPanel(pat: Pattern, back: boolean, lo: Layout, li: Layout, step = 1.0): Part {
  const P = back ? pat.back : pat.front;
  const poly = P.poly;
  const bb = bbox(poly);
  const nx = Math.ceil(bb.w / step) + 1, ny = Math.ceil(bb.h / step) + 1;
  const sx = bb.w / (nx - 1), sy = bb.h / (ny - 1);
  const inside = new Uint8Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) inside[j * nx + i] = pointInPoly(bb.x0 + i * sx + 1e-4, bb.y0 + j * sy + 1e-4, poly) ? 1 : 0;
  const used = new Int32Array(nx * ny).fill(-1);
  const tris: number[] = [];
  const lxs: number[] = [], lys: number[] = [];
  const vert = (i: number, j: number) => {
    const k = j * nx + i;
    if (used[k] >= 0) return used[k];
    let x = bb.x0 + i * sx, y = bb.y0 + j * sy;
    if (!inside[k]) {
      let best = Infinity, bx = x, by = y;
      for (let e = 0; e < poly.length; e++) {
        const r = segDist(x, y, poly[e], poly[(e + 1) % poly.length]);
        if (r.d < best) { best = r.d; bx = r.x; by = r.y; }
      }
      x = bx; y = by;
    }
    used[k] = lxs.length;
    lxs.push(x); lys.push(y);
    return used[k];
  };
  for (let j = 0; j < ny - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i;
      if (!(inside[a] || inside[a + 1] || inside[a + nx] || inside[a + nx + 1])) continue;
      const v00 = vert(i, j), v10 = vert(i + 1, j), v01 = vert(i, j + 1), v11 = vert(i + 1, j + 1);
      tris.push(v00, v01, v10, v10, v01, v11);
    }
  }
  const n = lxs.length;
  const base = new Float32Array(n * 3), dir = new Float32Array(n * 3), fade = new Float32Array(n), ao = new Float32Array(n);
  const uvOut = new Float32Array(n * 2), uvIn = new Float32Array(n * 2);
  const po = placement(lo), pi = placement(li);
  const role = back ? 'back' : 'front';
  const under = P.armL.length ? P.armL[P.armL.length - 1] : null;
  const underR = P.armR.length ? P.armR[P.armR.length - 1] : null;
  for (let v = 0; v < n; v++) {
    const lx = lxs[v], ly = lys[v];
    const pt = panelPoint(pat, back, lx, ly);
    base.set([pt.x, pt.y, pt.z], v * 3);
    dir.set([0, 0, back ? -1 : 1], v * 3);
    fade[v] = sstep(0, 3.5, seamDist(P, lx, ly, false));
    let a = 0.66 + 0.34 * sstep(0, 11, seamDist(P, lx, ly, true));
    if (under && underR) {
      const d1 = Math.hypot(lx - under.x, ly - under.y), d2 = Math.hypot(lx - underR.x, ly - underR.y);
      a *= 0.7 + 0.3 * sstep(0, 9, Math.min(d1, d2));
    }
    ao[v] = a;
    const [u, w] = po(role, lx, ly);
    uvOut[v * 2] = u; uvOut[v * 2 + 1] = w;
    const [u2, w2] = pi(role, lx, ly, P.W);
    uvIn[v * 2] = u2; uvIn[v * 2 + 1] = w2;
  }
  return { name: role, role, base, dir, fade, idx: new Uint32Array(tris), uvOut, uvIn, ao, flatten: true };
}

// ---------------------------------------------------------------- sleeve
function polyline(pts: THREE.Vector3[]) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
  return { pts, cum, len: cum[cum.length - 1] };
}
function samplePoly(pl: ReturnType<typeof polyline>, s: number) {
  const d = Math.max(0, Math.min(1, s)) * pl.len;
  let i = 1;
  while (i < pl.cum.length - 1 && pl.cum[i] < d) i++;
  const t = (d - pl.cum[i - 1]) / Math.max(1e-6, pl.cum[i] - pl.cum[i - 1]);
  return pl.pts[i - 1].clone().lerp(pl.pts[i], t);
}

function buildSleeve(pat: Pattern, right: boolean, lo: Layout, li: Layout): Part {
  const s = pat.sleeve!;
  const sgn = right ? -1 : 1;
  const frontArc = (right ? pat.front.armL : pat.front.armR).map((p) => panelPoint(pat, false, p.x, p.y)).reverse(); // underarm -> tip
  const backArc = (right ? pat.back.armR : pat.back.armL).map((p) => panelPoint(pat, true, p.x, p.y)); // tip -> underarm
  const pf = polyline(frontArc), pb = polyline(backArc);
  const NT = 56, NV = 22;
  const ring: THREE.Vector3[] = [];
  const c = new THREE.Vector3();
  for (let i = 0; i <= NT; i++) {
    const th = (2 * Math.PI * i) / NT;
    const p = th <= Math.PI ? samplePoly(pf, th / Math.PI) : samplePoly(pb, (th - Math.PI) / Math.PI);
    ring.push(p);
    if (i < NT) c.add(p);
  }
  c.multiplyScalar(1 / NT);
  const al = (s.droop * Math.PI) / 180;
  const d = new THREE.Vector3(sgn * Math.cos(al), -Math.sin(al), 0);
  const up = new THREE.Vector3(sgn * Math.sin(al), Math.cos(al), 0);
  const zz = new THREE.Vector3(0, 0, 1);
  const cuffC = c.clone().addScaledVector(d, s.Ls);
  const cuffW = s.Wt - 2 * s.inset;
  const rz = Math.max(3.4, (cuffW / (2 * Math.PI)) * 1.12);
  const ru = rz * 0.88;
  const n = (NT + 1) * (NV + 1);
  const base = new Float32Array(n * 3), dir = new Float32Array(n * 3), fade = new Float32Array(n), ao = new Float32Array(n);
  const uvOut = new Float32Array(n * 2), uvIn = new Float32Array(n * 2);
  const po = placement(lo), pi = placement(li);
  const role = right ? 'sleeveR' : 'sleeveL';
  const idx: number[] = [];
  let k = 0;
  const axisP = new THREE.Vector3();
  for (let j = 0; j <= NV; j++) {
    const v = j / NV;
    for (let i = 0; i <= NT; i++, k++) {
      const th = (2 * Math.PI * i) / NT;
      const phi = th - Math.PI / 2;
      const A = ring[i];
      const C = cuffC.clone().addScaledVector(zz, rz * Math.cos(phi)).addScaledVector(up, ru * Math.sin(phi));
      const sv = v;
      const P = A.clone().lerp(C, sv);
      // slight puff in the middle of the sleeve
      const out = P.clone().sub(c.clone().lerp(cuffC, sv));
      P.addScaledVector(out.clone().normalize(), Math.sin(Math.PI * sv) * 0.7);
      base.set([P.x, P.y, P.z], k * 3);
      axisP.copy(c).lerp(cuffC, sv);
      const dd = P.clone().sub(axisP).normalize();
      dir.set([dd.x, dd.y, dd.z], k * 3);
      fade[k] = sstep(0.0, 0.18, v) * (1 - 0.0);
      ao[k] = (0.8 + 0.2 * Math.min(1, Math.abs(Math.sin(th / 2)) * 2.2)) * (1 - 0.1 * sstep(0.85, 1, v)) * (0.86 + 0.14 * sstep(0, 0.25, v));
      const x0 = (s.Wt * i) / NT;
      let lx = s.inset * v + (s.Wt - 2 * s.inset * v) * (i / NT);
      const top = sleeveTop(s, x0);
      const ly = top + v * (s.H - top);
      if (!right) lx = s.Wt - lx;
      const [u, w] = po(role, lx, ly);
      uvOut[k * 2] = u; uvOut[k * 2 + 1] = w;
      const [u2, w2] = pi(role, lx, ly, s.Wt);
      uvIn[k * 2] = u2; uvIn[k * 2 + 1] = w2;
    }
  }
  for (let j = 0; j < NV; j++) for (let i = 0; i < NT; i++) {
    const a = j * (NT + 1) + i, b = a + 1, c2 = a + NT + 1, e = c2 + 1;
    idx.push(a, c2, b, b, c2, e);
  }
  return { name: role, role, base, dir, fade, idx: new Uint32Array(idx), uvOut, uvIn, ao, flatten: true };
}

// ---------------------------------------------------------------- neck rib
function buildRib(pat: Pattern, back: boolean, lo: Layout): Part {
  const P = back ? pat.back : pat.front;
  const pts = P.neck.map((p) => panelPoint(pat, back, p.x, p.y));
  // lift rim slightly outward
  pts.forEach((p) => { p.z += back ? -0.2 : 0.2; });
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const R = pat.neckRibR * (pat.collar ? 1.9 : pat.hood ? 1.5 : 1);
  const TS = 48, RS = 8;
  const g = new THREE.TubeGeometry(curve, TS, R, RS, false);
  const pos = g.attributes.position.array as Float32Array;
  const n = pos.length / 3;
  const nrm = g.attributes.normal.array as Float32Array;
  const uvOut = new Float32Array(n * 2);
  const role = back ? 'ribB' : 'ribF';
  const po = placement(lo);
  const piece = lo.pieces.find((p) => p.role === role);
  for (let i = 0; i <= TS; i++) for (let j = 0; j <= RS; j++) {
    const k = i * (RS + 1) + j;
    const [u, w] = po(role, (i / TS) * (piece?.w || 1), (j / RS) * (piece?.h || 1));
    uvOut[k * 2] = u; uvOut[k * 2 + 1] = w;
  }
  const out: Part = {
    name: role, role, base: new Float32Array(pos), dir: new Float32Array(nrm), fade: new Float32Array(n),
    idx: new Uint32Array(g.index!.array), uvOut, uvIn: null, ao: new Float32Array(n).fill(0.92), flatten: true,
  };
  g.dispose();
  return out;
}

export function buildParts(pat: Pattern, lo: Layout, li: Layout): Part[] {
  const parts: Part[] = [buildPanel(pat, false, lo, li), buildPanel(pat, true, lo, li)];
  if (pat.sleeve) { parts.push(buildSleeve(pat, true, lo, li)); parts.push(buildSleeve(pat, false, lo, li)); }
  if (!pat.bottom) { parts.push(buildRib(pat, false, lo)); parts.push(buildRib(pat, true, lo)); }
  // orient triangles so normals point away from the part's own axis
  for (const p of parts) orient(p);
  return parts;
}

function orient(p: Part) {
  let score = 0;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), nrm = new THREE.Vector3(), cen = new THREE.Vector3();
  const stepN = Math.max(1, Math.floor(p.idx.length / 3 / 600));
  for (let t = 0; t < p.idx.length; t += 3 * stepN) {
    a.fromArray(p.base, p.idx[t] * 3); b.fromArray(p.base, p.idx[t + 1] * 3); c.fromArray(p.base, p.idx[t + 2] * 3);
    nrm.copy(b).sub(a).cross(c.clone().sub(a));
    cen.copy(a).add(b).add(c).multiplyScalar(1 / 3);
    const d = new THREE.Vector3().fromArray(p.dir, p.idx[t] * 3);
    score += nrm.dot(d) > 0 ? 1 : -1;
  }
  if (score < 0) for (let t = 0; t < p.idx.length; t += 3) { const x = p.idx[t + 1]; p.idx[t + 1] = p.idx[t + 2]; p.idx[t + 2] = x; }
}

// ---------------------------------------------------------------- wrinkles
export function displace(part: Part, amount: number, flat: boolean, out: Float32Array) {
  const n = part.base.length / 3;
  const zs = flat && part.flatten ? 0.16 : 1;
  // 3D folds: stronger relief so cloth reads as volume under the studio light (flat-lay keeps it subtle)
  const amp = amount * (flat ? 1.15 : 2.4);
  for (let i = 0; i < n; i++) {
    const x = part.base[i * 3], y = part.base[i * 3 + 1], z = part.base[i * 3 + 2];
    let dsp = 0;
    if (amp > 0 && part.fade[i] > 0) {
      const n1 = (fbm(x * 0.075 + 4, y * 0.05 + 2, 1, 3) - 0.5) * 2;
      const n2 = (fbm(x * 0.26 + 9, y * 0.26 + 1, 5, 2) - 0.5) * 2;
      const fold = Math.sin(x * 0.42 + n1 * 3.2) * sstep(0, 35, -y) * 0.45;
      dsp = (0.55 * n1 + 0.22 * n2 + fold) * amp * part.fade[i];
    }
    out[i * 3] = x + part.dir[i * 3] * dsp * (flat ? 0.3 : 1);
    out[i * 3 + 1] = y + part.dir[i * 3 + 1] * dsp * (flat ? 0.3 : 1);
    out[i * 3 + 2] = z * zs + part.dir[i * 3 + 2] * dsp * zs;
  }
}

export function garmentHeight(pat: Pattern) {
  let H = pat.front.H;
  if (pat.sleeve && pat.sleeve.droop > 50) H = Math.max(H, pat.front.H);
  return H;
}
