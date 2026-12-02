export interface Pt { x: number; y: number }

export type Role =
  | 'front' | 'back' | 'sleeveR' | 'sleeveL' | 'ribF' | 'ribB' | 'hoodL' | 'hoodR' | 'pocket'
  | 'label' | 'hemF' | 'hemB' | 'hemSR' | 'hemSL' | 'waist' | 'collar' | 'cuffR' | 'cuffL';

export interface PieceDef {
  id: string;
  role: Role;
  name: string;
  poly: Pt[];
  seam: boolean[];
  w: number;
  h: number;
  cut: number;
  labelPos: 'above' | 'below' | 'none';
  inside?: boolean;
}
export interface PlacedPiece extends PieceDef { ox: number; oy: number }
export interface Layout { side: 'outside' | 'inside'; pieces: PlacedPiece[]; x: number; y: number; w: number; h: number }

export interface PanelDef {
  poly: Pt[]; seam: boolean[]; W: number; H: number;
  armL: Pt[]; armR: Pt[]; // tip -> underarm
  neck: Pt[]; // left -> right
}
export interface SleeveDef { Wt: number; H: number; capH: number; inset: number; droop: number; Ls: number }

export interface GarmentDef {
  id: string;
  name: string;
  sub: string;
  category: 'Realistic' | 'T-shirts' | 'Polo' | 'Shirts' | 'Long sleeve' | 'Hoodies' | 'Motocross' | 'Bottoms';
  /** Optional realistic 3D model (key in MODEL_URLS); the 2D pattern still comes from `kind`. */
  model?: string;
  family: 'tee' | 'bottom';
  kind: string;
}

export interface Pattern {
  garment: GarmentDef;
  outside: PieceDef[];
  inside: PieceDef[];
  front: PanelDef;
  back: PanelDef;
  sleeve: SleeveDef | null;
  depth: number; // cm body thickness
  kd: number;
  neckRibR: number; // rib tube radius cm
  hood: boolean;
  collar: boolean;
  bottom: boolean;
}

export const GARMENTS: GarmentDef[] = [
  // Realistic 3D models (MIT / CC0, see src/assets/models/ATTRIBUTION.md)
  { id: 'real-tee-mit', name: 'REALISTIC T-SHIRT', sub: 'Textured 3D model · MIT', category: 'Realistic', family: 'tee', kind: 'tee-crew', model: 'tshirt-mit' },
  { id: 'real-tee-cc0', name: 'REALISTIC T-SHIRT', sub: 'Textured 3D model · CC0', category: 'Realistic', family: 'tee', kind: 'tee-crew', model: 'tshirt-cc0' },
  { id: 'real-shirt-cc0', name: 'REALISTIC SHIRT', sub: 'Textured 3D model · CC0', category: 'Realistic', family: 'tee', kind: 'polo', model: 'shirt-cc0' },
  { id: 'real-hoodie-cc0', name: 'REALISTIC HOODIE', sub: 'Textured 3D model · CC0', category: 'Realistic', family: 'tee', kind: 'hoodie', model: 'hoodie-cc0' },
  { id: 'real-jacket-cc0', name: 'REALISTIC JACKET', sub: 'Textured 3D model · CC0', category: 'Realistic', family: 'tee', kind: 'long', model: 'jacket-cc0' },
  { id: 'real-trenchcoat-cc0', name: 'REALISTIC TRENCHCOAT', sub: 'Textured 3D model · CC0', category: 'Realistic', family: 'tee', kind: 'long', model: 'trenchcoat-cc0' },
  { id: 'real-jeans-cc0', name: 'REALISTIC JEANS', sub: 'Textured 3D model · CC0', category: 'Realistic', family: 'bottom', kind: 'pants', model: 'jeans-cc0' },
  { id: 'real-shorts-cc0', name: 'REALISTIC SHORTS', sub: 'Textured 3D model · CC0', category: 'Realistic', family: 'bottom', kind: 'shorts', model: 'shorts-cc0' },
  { id: 'real-dress-cc0', name: 'REALISTIC DRESS', sub: 'Textured 3D model · CC0', category: 'Realistic', family: 'tee', kind: 'tee-women', model: 'dress-cc0' },
  { id: 'real-skirt-cc0', name: 'REALISTIC SKIRT', sub: 'Textured 3D model · CC0', category: 'Realistic', family: 'bottom', kind: 'shorts', model: 'skirt-cc0' },
  { id: 'real-shirt-parzival', name: 'REALISTIC T-SHIRT', sub: 'Textured 3D model · MIT (AvatarParzival)', category: 'Realistic', family: 'tee', kind: 'polo', model: 'shirt-parzival' },
  { id: 'real-tee-poly', name: 'REALISTIC T-SHIRT', sub: 'Converted 3D model · Poly (licence to confirm)', category: 'Realistic', family: 'tee', kind: 'tee-crew', model: 'tshirt-poly' },
  { id: 'real-ls-poly', name: 'REALISTIC LONG SLEEVE TEE', sub: 'Converted 3D model · Poly base', category: 'Realistic', family: 'tee', kind: 'long', model: 'ls-poly' },
  { id: 'real-tank-poly', name: 'REALISTIC TANK', sub: 'Converted 3D model · Poly base', category: 'Realistic', family: 'tee', kind: 'tank', model: 'tank-poly' },
  { id: 'real-hoodie-cb', name: 'REALISTIC HOODIE', sub: 'Textured 3D model · criticberlin (owner-reported licence)', category: 'Realistic', family: 'tee', kind: 'hoodie', model: 'hoodie-criticberlin' },
  { id: 'real-boots-cc0', name: 'REALISTIC BOOTS', sub: 'Textured 3D model · CC0', category: 'Realistic', family: 'bottom', kind: 'pants', model: 'cc-boots' },
  { id: 'real-shoes-cc0', name: 'REALISTIC SHOES', sub: 'Textured 3D model · CC0', category: 'Realistic', family: 'bottom', kind: 'pants', model: 'cc-shoes' },
  { id: 'real-bra-cc0', name: 'REALISTIC BRA', sub: 'Textured 3D model · CC0', category: 'Realistic', family: 'tee', kind: 'tee-women', model: 'cc-bra' },
  { id: 'real-briefs-cc0', name: 'REALISTIC BRIEFS', sub: 'Textured 3D model · CC0', category: 'Realistic', family: 'bottom', kind: 'shorts', model: 'cc-briefs' },
  { id: 'real-panties-cc0', name: 'REALISTIC PANTIES', sub: 'Textured 3D model · CC0', category: 'Realistic', family: 'bottom', kind: 'shorts', model: 'cc-panties' },
  { id: 'real-suit-siddu', name: 'REALISTIC SHORT TROUSERS', sub: "Men's suit short pant · MIT", category: 'Realistic', family: 'tee', kind: 'long', model: 'suit-siddu' },
  // T-shirts (names/sub-titles follow the Models catalogue in t17.pdf)
  { id: 'tee-crew', name: 'T-SHIRT FLAT', sub: "Men's Crew neck", category: 'T-shirts', family: 'tee', kind: 'tee-crew' },
  { id: 'tee-draped', name: 'T-SHIRT DRAPED', sub: "Men's Crew neck", category: 'T-shirts', family: 'tee', kind: 'tee-crew' },
  { id: 'tee-onbody', name: 'T-SHIRT ON BODY', sub: "Men's Crew neck", category: 'T-shirts', family: 'tee', kind: 'tee-crew' },
  { id: 'tee-women', name: 'T-SHIRT FLAT', sub: "Women's Crew neck", category: 'T-shirts', family: 'tee', kind: 'tee-women' },
  { id: 'tee-women-onbody', name: 'T-SHIRT ON BODY', sub: "Women's Crew neck", category: 'T-shirts', family: 'tee', kind: 'tee-women' },
  { id: 'tee-oversize-flat', name: 'T-SHIRT FLAT', sub: 'Oversize crew neck', category: 'T-shirts', family: 'tee', kind: 'tee-over' },
  { id: 'tee-oversize-draped', name: 'T-SHIRT DRAPED', sub: 'Oversize crew neck', category: 'T-shirts', family: 'tee', kind: 'tee-over' },
  { id: 'tee-oversize-onbody', name: 'T-SHIRT ON BODY', sub: 'Oversize crew neck', category: 'T-shirts', family: 'tee', kind: 'tee-over' },
  { id: 'tee-vneck', name: 'T-SHIRT FLAT', sub: "Men's V-neck", category: 'T-shirts', family: 'tee', kind: 'tee-v' },
  { id: 'tee-vneck-draped', name: 'T-SHIRT DRAPED', sub: "Men's V-neck", category: 'T-shirts', family: 'tee', kind: 'tee-v' },
  { id: 'tee-vneck-onbody', name: 'T-SHIRT ON BODY', sub: "Men's V-neck", category: 'T-shirts', family: 'tee', kind: 'tee-v' },
  { id: 'tee-hockey', name: 'HOCKEY T-SHIRT ON BODY', sub: "Men's short sleeve, mesh sides", category: 'T-shirts', family: 'tee', kind: 'tee-boxy' },
  { id: 'tee-boxy', name: 'BOXY TEE', sub: 'Heavyweight drop shoulder', category: 'T-shirts', family: 'tee', kind: 'tee-boxy' },
  { id: 'tee-crop', name: 'CROPPED TEE', sub: "Women's boxy crop", category: 'T-shirts', family: 'tee', kind: 'tee-crop' },
  { id: 'tee-kids', name: 'KIDS TEE', sub: 'Youth crew neck', category: 'T-shirts', family: 'tee', kind: 'tee-kids' },
  { id: 'tank', name: 'TANK TOP', sub: "Men's sleeveless", category: 'T-shirts', family: 'tee', kind: 'tank' },
  // Polo & shirts
  { id: 'polo', name: 'POLO SHIRT FLAT', sub: "Men's", category: 'Polo', family: 'tee', kind: 'polo' },
  { id: 'polo-draped', name: 'POLO SHIRT DRAPED', sub: "Men's", category: 'Polo', family: 'tee', kind: 'polo' },
  { id: 'polo-onbody', name: 'POLO SHIRT ON BODY', sub: "Men's", category: 'Polo', family: 'tee', kind: 'polo' },
  { id: 'shirt-ss', name: 'SHORT SLEEVE SHIRT ON BODY', sub: "Men's button-up, short sleeve", category: 'Shirts', family: 'tee', kind: 'polo' },
  // Long sleeve
  { id: 'long-crew', name: 'LONG SLEEVE TEE FLAT', sub: "Men's long sleeve, relaxed fit", category: 'Long sleeve', family: 'tee', kind: 'long' },
  { id: 'long-onbody', name: 'LONG SLEEVE TEE ON BODY', sub: "Men's long sleeve, relaxed fit", category: 'Long sleeve', family: 'tee', kind: 'long' },
  { id: 'long-bent', name: 'LONG SLEEVE TEE ARMS BENT', sub: "Men's long sleeve, relaxed fit", category: 'Long sleeve', family: 'tee', kind: 'long' },
  { id: 'long-down', name: 'LONG SLEEVE TEE ARMS DOWN', sub: "Men's long sleeve, relaxed fit", category: 'Long sleeve', family: 'tee', kind: 'long' },
  { id: 'long-vneck', name: 'LONG SLEEVE TEE', sub: "Women's V-neck", category: 'Long sleeve', family: 'tee', kind: 'long-v' },
  // Hoodies & sweatshirts
  { id: 'hoodie', name: 'HOODIE FLAT', sub: "Men's", category: 'Hoodies', family: 'tee', kind: 'hoodie' },
  { id: 'hoodie-draped', name: 'HOODIE DRAPED', sub: "Men's", category: 'Hoodies', family: 'tee', kind: 'hoodie' },
  { id: 'hoodie-onbody', name: 'HOODIE ON BODY', sub: "Men's", category: 'Hoodies', family: 'tee', kind: 'hoodie' },
  { id: 'hoodie-relaxed', name: 'HOODIE RELAXED', sub: "Men's", category: 'Hoodies', family: 'tee', kind: 'hoodie' },
  { id: 'hoodie-pocket', name: 'HOODIE HANDS IN POCKET', sub: "Men's", category: 'Hoodies', family: 'tee', kind: 'hoodie' },
  { id: 'sweatshirt', name: 'SWEATSHIRT', sub: 'Crew neck fleece', category: 'Hoodies', family: 'tee', kind: 'sweat' },
  // Motocross
  { id: 'moto-jersey', name: 'SPORT JERSEY ON BODY', sub: "Men's long sleeve, mesh panels", category: 'Motocross', family: 'tee', kind: 'long' },
  { id: 'moto-jersey-bent', name: 'SPORT JERSEY ARMS BENT', sub: "Men's long sleeve, mesh panels", category: 'Motocross', family: 'tee', kind: 'long' },
  { id: 'moto-jersey-down', name: 'SPORT JERSEY ARMS DOWN', sub: "Men's long sleeve, mesh panels", category: 'Motocross', family: 'tee', kind: 'long' },
  { id: 'moto-pants', name: 'MOTOCROSS PANTS', sub: 'Side strips, back yoke', category: 'Motocross', family: 'bottom', kind: 'pants' },
  // Bottoms
  { id: 'pants', name: 'SWEATPANTS', sub: 'Straight leg', category: 'Bottoms', family: 'bottom', kind: 'pants' },
  { id: 'joggers', name: 'JOGGERS', sub: 'Tapered cuff', category: 'Bottoms', family: 'bottom', kind: 'joggers' },
  { id: 'shorts', name: 'SHORTS', sub: 'Athletic cut', category: 'Bottoms', family: 'bottom', kind: 'shorts' },
];

export const getGarment = (id: string) => GARMENTS.find((g) => g.id === id) || GARMENTS[0];

// ---------------------------------------------------------------- geometry helpers
export function bbox(poly: Pt[]) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of poly) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}
export function pointInPoly(x: number, y: number, poly: Pt[]) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}
const bez = (p0: Pt, c: Pt, p1: Pt, t: number): Pt => ({
  x: (1 - t) * (1 - t) * p0.x + 2 * (1 - t) * t * c.x + t * t * p1.x,
  y: (1 - t) * (1 - t) * p0.y + 2 * (1 - t) * t * c.y + t * t * p1.y,
});
const rect = (w: number, h: number): { poly: Pt[]; seam: boolean[] } => ({
  poly: [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }],
  seam: [false, false, false, false],
});

interface TeeP {
  W: number; H: number; neckW: number; ndF: number; ndB: number; v?: boolean;
  drop: number; tip: number; armIn: number; armY: number; bulge: number; hemIn: number;
  sleeve: SleeveDef | null; depth: number; ribH: number;
  hood?: boolean; collar?: boolean; label: string;
}

function teePanel(p: TeeP, back: boolean): PanelDef {
  const { W, H, neckW, drop, tip, armIn, armY, bulge } = p;
  const nd = back ? p.ndB : p.ndF;
  const cx = W / 2, nL = cx - neckW / 2, nR = cx + neckW / 2;
  const pts: Pt[] = [];
  const seam: boolean[] = [];
  const push = (x: number, y: number, s: boolean) => { pts.push({ x, y }); seam.push(s); };
  const N = 12;
  const armL: Pt[] = [];
  const P0 = { x: tip, y: drop }, C = { x: tip + bulge, y: (drop + armY) / 2 }, P1 = { x: armIn, y: armY };
  for (let i = 0; i <= N; i++) armL.push(bez(P0, C, P1, i / N));
  const armR = armL.map((a) => ({ x: W - a.x, y: a.y }));
  push(nL, 0, true);
  armL.forEach((a, i) => push(a.x, a.y, i === armL.length - 1));
  push(p.hemIn, H, false);
  push(W - p.hemIn, H, true);
  for (let i = armR.length - 1; i >= 0; i--) push(armR[i].x, armR[i].y, i === 0);
  push(nR, 0, false);
  const neck: Pt[] = [{ x: nL, y: 0 }];
  const NN = 18;
  const tmp: Pt[] = [];
  for (let k = 1; k < NN; k++) {
    const a = (Math.PI * k) / NN;
    const x = cx + (neckW / 2) * Math.cos(a);
    const y = p.v && !back ? nd * (1 - Math.abs(x - cx) / (neckW / 2)) : nd * Math.pow(Math.sin(a), 0.8);
    tmp.push({ x, y });
  }
  for (const t of tmp) push(t.x, t.y, false);
  for (let i = tmp.length - 1; i >= 0; i--) neck.push(tmp[i]);
  neck.push({ x: nR, y: 0 });
  return { poly: pts, seam, W, H, armL, armR, neck };
}

function sleeveTopY(s: SleeveDef, x: number) {
  const t = Math.min(1, (x < s.Wt / 2 ? x : s.Wt - x) / (s.Wt / 2));
  return (s.capH * (1 + Math.cos(Math.PI * t))) / 2;
}
export const sleeveTop = sleeveTopY;

function sleevePoly(s: SleeveDef) {
  const poly: Pt[] = [];
  const N = 28;
  for (let i = 0; i <= N; i++) { const x = (s.Wt * i) / N; poly.push({ x, y: sleeveTopY(s, x) }); }
  poly.push({ x: s.Wt - s.inset, y: s.H });
  poly.push({ x: s.inset, y: s.H });
  return { poly, seam: poly.map(() => false) };
}

function hoodPoly(W: number, H: number) {
  const poly: Pt[] = [{ x: 0, y: H }, { x: 0, y: H * 0.38 }];
  for (let i = 1; i <= 14; i++) {
    const t = (Math.PI / 2) * (i / 14);
    poly.push({ x: W * 0.78 * (1 - Math.cos(t)), y: H * 0.38 * (1 - Math.sin(t)) });
  }
  poly.push({ x: W, y: 0 }, { x: W, y: H });
  return { poly, seam: poly.map(() => false) };
}
function pocketPoly(w: number, h: number) {
  const poly: Pt[] = [{ x: w * 0.08, y: 0 }, { x: w * 0.92, y: 0 }, { x: w, y: h * 0.45 }, { x: w * 0.9, y: h }, { x: w * 0.1, y: h }, { x: 0, y: h * 0.45 }];
  return { poly, seam: poly.map(() => false) };
}

const TEE: Record<string, TeeP> = {
  'tee-crew': { W: 53, H: 73, neckW: 19, ndF: 8.5, ndB: 2.6, drop: 4, tip: 3, armIn: 2.2, armY: 24, bulge: 3.2, hemIn: 0, depth: 10, ribH: 2.2, label: 'tee', sleeve: { Wt: 33, H: 17, capH: 10, inset: 0, droop: 38, Ls: 12 } },
  'tee-women': { W: 47, H: 66, neckW: 17, ndF: 8, ndB: 2.4, drop: 3.6, tip: 2.6, armIn: 1.8, armY: 21, bulge: 2.8, hemIn: 1.5, depth: 8.5, ribH: 2, label: 'tee', sleeve: { Wt: 29, H: 15, capH: 9, inset: 0, droop: 38, Ls: 11 } },
  'tee-v': { W: 47, H: 66, neckW: 17, ndF: 13, ndB: 2.4, v: true, drop: 3.6, tip: 2.6, armIn: 1.8, armY: 21, bulge: 2.8, hemIn: 1.5, depth: 8.5, ribH: 2, label: 'tee', sleeve: { Wt: 29, H: 15, capH: 9, inset: 0, droop: 38, Ls: 11 } },
  'tee-boxy': { W: 58, H: 70, neckW: 20, ndF: 8, ndB: 2.6, drop: 5, tip: 2, armIn: 2.5, armY: 27, bulge: 2.6, hemIn: 0, depth: 11, ribH: 2.4, label: 'tee', sleeve: { Wt: 38, H: 20, capH: 11, inset: 0, droop: 34, Ls: 14 } },
  'tee-over': { W: 64, H: 76, neckW: 21, ndF: 9, ndB: 2.8, drop: 6, tip: 2, armIn: 2.5, armY: 30, bulge: 2.4, hemIn: 0, depth: 11.5, ribH: 2.4, label: 'tee', sleeve: { Wt: 42, H: 23, capH: 12, inset: 0, droop: 32, Ls: 16 } },
  'tee-crop': { W: 50, H: 50, neckW: 18, ndF: 8, ndB: 2.5, drop: 3.5, tip: 2.5, armIn: 2, armY: 22, bulge: 3, hemIn: 0, depth: 9, ribH: 2, label: 'tee', sleeve: { Wt: 31, H: 15, capH: 9, inset: 0, droop: 38, Ls: 11 } },
  'tee-kids': { W: 38, H: 50, neckW: 14, ndF: 6.5, ndB: 2, drop: 3, tip: 2, armIn: 1.6, armY: 17, bulge: 2.2, hemIn: 0, depth: 7.5, ribH: 1.8, label: 'tee', sleeve: { Wt: 24, H: 12, capH: 7, inset: 0, droop: 38, Ls: 9 } },
  polo: { W: 54, H: 74, neckW: 17, ndF: 10, ndB: 3, drop: 4, tip: 3, armIn: 2.2, armY: 24, bulge: 3.2, hemIn: 0, depth: 10, ribH: 2.4, collar: true, label: 'polo', sleeve: { Wt: 34, H: 20, capH: 10, inset: 1, droop: 38, Ls: 14 } },
  tank: { W: 48, H: 72, neckW: 21, ndF: 14, ndB: 7, drop: 0, tip: 8.5, armIn: 3, armY: 24, bulge: 5, hemIn: 0, depth: 9, ribH: 2.2, sleeve: null, label: 'tank' },
  long: { W: 53, H: 73, neckW: 19, ndF: 8.5, ndB: 2.6, drop: 4, tip: 3, armIn: 2.2, armY: 24, bulge: 3.2, hemIn: 0, depth: 10, ribH: 2.2, label: 'tee', sleeve: { Wt: 36, H: 62, capH: 11, inset: 9, droop: 70, Ls: 54 } },
  'long-v': { W: 47, H: 66, neckW: 17, ndF: 13, ndB: 2.4, v: true, drop: 3.6, tip: 2.6, armIn: 1.8, armY: 21, bulge: 2.8, hemIn: 1.5, depth: 8.5, ribH: 2, label: 'tee', sleeve: { Wt: 31, H: 59, capH: 9, inset: 8, droop: 70, Ls: 51 } },
  sweat: { W: 58, H: 70, neckW: 19, ndF: 7.5, ndB: 2.6, drop: 5, tip: 2.5, armIn: 2.5, armY: 26, bulge: 2.6, hemIn: 0, depth: 12, ribH: 2.6, label: 'sweat', sleeve: { Wt: 40, H: 62, capH: 12, inset: 11, droop: 68, Ls: 54 } },
  hoodie: { W: 60, H: 72, neckW: 21, ndF: 8, ndB: 3, drop: 5, tip: 2.5, armIn: 2.5, armY: 27, bulge: 2.6, hemIn: 0, depth: 13, ribH: 2.8, hood: true, label: 'hoodie', sleeve: { Wt: 42, H: 63, capH: 12, inset: 12, droop: 68, Ls: 55 } },
};

const BOTTOM: Record<string, { W: number; H: number; waist: number; leg: number; hemOut: number; rise: number; depth: number; label: string }> = {
  pants: { W: 54, H: 100, waist: 42, leg: 21, hemOut: 4, rise: 30, depth: 10, label: 'pants' },
  joggers: { W: 54, H: 98, waist: 42, leg: 13, hemOut: 8, rise: 30, depth: 10, label: 'joggers' },
  shorts: { W: 54, H: 46, waist: 42, leg: 25, hemOut: 1, rise: 30, depth: 10, label: 'shorts' },
};

function bottomPanel(p: (typeof BOTTOM)[string], back: boolean): PanelDef {
  const { W, H } = p;
  const cx = W / 2;
  const a = (W - p.waist) / 2 + (back ? -0.5 : 0);
  const rise = back ? p.rise + 2 : p.rise;
  const hemL = p.hemOut, hemIn = cx - 0.8;
  const pts: Pt[] = [];
  const seam: boolean[] = [];
  const push = (x: number, y: number, s: boolean) => { pts.push({ x, y }); seam.push(s); };
  const legW = Math.max(p.leg, 8);
  void legW;
  push(a, 0, true); // waist left -> side seam
  push(0, 22, true);
  push(hemL, H, false); // hem
  push(hemL + (p.leg), H, true); // inseam up
  push(cx - 0.4, rise, true);
  push(cx + 0.4, rise, true);
  push(W - hemL - p.leg, H, false);
  push(W - hemL, H, true);
  push(W, 22, true);
  push(W - a, 0, false);
  void hemIn;
  return { poly: pts, seam, W, H, armL: [], armR: [], neck: [] };
}

const cache = new Map<string, Pattern>();

export function getPattern(id: string): Pattern {
  const hit = cache.get(id);
  if (hit) return hit;
  const g = getGarment(id);
  const pat = g.family === 'tee' ? buildTee(g) : buildBottom(g);
  cache.set(id, pat);
  return pat;
}

const mk = (role: Role, name: string, base: { poly: Pt[]; seam: boolean[] }, cut = 1, labelPos: PieceDef['labelPos'] = 'below', inside = false): PieceDef => {
  const b = bbox(base.poly);
  const poly = base.poly.map((p) => ({ x: p.x - b.x0, y: p.y - b.y0 }));
  return { id: role + (inside ? '-in' : ''), role, name, poly, seam: base.seam, w: b.w, h: b.h, cut, labelPos, inside };
};

function buildTee(g: GarmentDef): Pattern {
  const p = TEE[g.kind];
  const front = teePanel(p, false);
  const back = teePanel(p, true);
  const out: PieceDef[] = [];
  const inn: PieceDef[] = [];
  const ribLen = (pts: Pt[]) => { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); return L; };
  const ribF = rect(ribLen(front.neck) * 0.88, p.ribH);
  const ribB = rect(ribLen(back.neck) * 0.88, p.ribH);
  out.push(mk('ribF', 'Neck rib · front', ribF, 1, 'above'));
  out.push(mk('ribB', 'Neck rib · back', ribB, 1, 'none'));
  const s = p.sleeve;
  if (s) {
    out.push(mk('sleeveR', 'Right sleeve', sleevePoly(s)));
    out.push(mk('sleeveL', 'Left sleeve', sleevePoly(s)));
  }
  out.push(mk('front', 'Front', { poly: front.poly, seam: front.seam }));
  out.push(mk('back', 'Back', { poly: back.poly, seam: back.seam }));
  if (p.collar) out.push(mk('collar', 'Collar', rect(34, 7)));
  if (p.hood) {
    out.push(mk('hoodL', 'Hood · left', hoodPoly(30, 40), 1));
    out.push(mk('hoodR', 'Hood · right', hoodPoly(30, 40), 1));
    out.push(mk('pocket', 'Kangaroo pocket', pocketPoly(34, 20)));
    out.push(mk('cuffR', 'Cuff · right', rect(18, 9), 1));
    out.push(mk('cuffL', 'Cuff · left', rect(18, 9), 1));
    out.push(mk('hemF', 'Waistband', rect(p.W - 4, 10), 1));
  }
  // inside pieces
  inn.push(mk('front', 'Front · inside', { poly: front.poly, seam: front.seam }, 1, 'above', true));
  inn.push(mk('back', 'Back · inside', { poly: back.poly, seam: back.seam }, 1, 'above', true));
  if (s) {
    inn.push(mk('sleeveR', 'Right sleeve · inside', sleevePoly(s), 1, 'below', true));
    inn.push(mk('sleeveL', 'Left sleeve · inside', sleevePoly(s), 1, 'below', true));
    const sw = Math.max(s.Wt - 2 * s.inset, 12) * 1.0;
    inn.push(mk('hemSR', 'Right sleeve hem facing · inside', rect(sw, 2.2), 1, 'below', true));
    inn.push(mk('hemSL', 'Left sleeve hem facing · inside', rect(sw, 2.2), 1, 'below', true));
  }
  const bodyW = bbox(front.poly).w;
  inn.push(mk('hemF', 'Hem facing · front · inside', rect(bodyW - 2, 2.2), 1, 'below', true));
  inn.push(mk('hemB', 'Hem facing · back · inside', rect(bodyW - 2, 2.2), 1, 'below', true));
  inn.push(mk('label', 'Neck label', rect(5.5, 2.4), 1, 'none', true));
  return {
    garment: g, outside: out, inside: inn, front, back, sleeve: s, depth: p.depth, kd: Math.min(26, p.W / 2),
    neckRibR: p.ribH * 0.42, hood: !!p.hood, collar: !!p.collar, bottom: false,
  };
}

function buildBottom(g: GarmentDef): Pattern {
  const p = BOTTOM[g.kind];
  const front = bottomPanel(p, false);
  const back = bottomPanel(p, true);
  const out: PieceDef[] = [];
  out.push(mk('waist', 'Waistband', rect(p.waist * 2, 6), 1, 'above'));
  out.push(mk('front', 'Front', { poly: front.poly, seam: front.seam }));
  out.push(mk('back', 'Back', { poly: back.poly, seam: back.seam }));
  out.push(mk('pocket', 'Pocket', pocketPoly(18, 20), 2));
  if (g.kind === 'joggers') {
    out.push(mk('cuffR', 'Cuff · right', rect(p.leg + 2, 10), 1));
    out.push(mk('cuffL', 'Cuff · left', rect(p.leg + 2, 10), 1));
  }
  const inn: PieceDef[] = [
    mk('front', 'Front · inside', { poly: front.poly, seam: front.seam }, 1, 'above', true),
    mk('back', 'Back · inside', { poly: back.poly, seam: back.seam }, 1, 'above', true),
    mk('waist', 'Waistband · inside', rect(p.waist * 2, 6), 1, 'below', true),
    mk('label', 'Neck label', rect(5.5, 2.4), 1, 'none', true),
  ];
  return { garment: g, outside: out, inside: inn, front, back, sleeve: null, depth: p.depth, kd: 13, neckRibR: 1, hood: false, collar: false, bottom: true };
}

// ---------------------------------------------------------------- layouts
const layoutCache = new Map<string, Layout>();
export function layoutFor(pat: Pattern, side: 'outside' | 'inside'): Layout {
  const key = pat.garment.id + side;
  const hit = layoutCache.get(key);
  if (hit) return hit;
  const L = side === 'outside' ? layoutOut(pat) : layoutIn(pat);
  layoutCache.set(key, L);
  return L;
}

function finish(side: 'outside' | 'inside', pieces: PlacedPiece[]): Layout {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pieces) {
    x0 = Math.min(x0, p.ox); y0 = Math.min(y0, p.oy - 5); x1 = Math.max(x1, p.ox + p.w); y1 = Math.max(y1, p.oy + p.h + 8);
  }
  return { side, pieces, x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
const place = (d: PieceDef, ox: number, oy: number): PlacedPiece => ({ ...d, ox, oy });

function layoutOut(pat: Pattern): Layout {
  const get = (r: Role) => pat.outside.find((p) => p.role === r);
  const front = get('front')!, back = get('back')!;
  const gap = 8;
  const bx = [0, front.w + gap];
  const cx = [bx[0] + front.w / 2, bx[1] + back.w / 2];
  const res: PlacedPiece[] = [];
  let y = 0;
  if (pat.bottom) {
    const waist = get('waist')!;
    res.push(place(waist, cx[0] - waist.w / 2 + front.w / 2 + gap / 2, 0));
    y = waist.h + 12;
    res.push(place(front, bx[0], y));
    res.push(place(back, bx[1], y));
    let ex = bx[1] + back.w + 14;
    let ey = y;
    for (const r of ['pocket', 'cuffR', 'cuffL'] as Role[]) {
      const p = get(r);
      if (!p) continue;
      res.push(place(p, ex, ey));
      ey += p.h + 12;
    }
    return finish('outside', res);
  }
  const ribF = get('ribF')!, ribB = get('ribB')!;
  res.push(place(ribF, cx[0] - ribF.w / 2, 0));
  res.push(place(ribB, cx[1] - ribB.w / 2, 0));
  y = ribF.h + 7;
  const sR = get('sleeveR'), sL = get('sleeveL');
  if (sR && sL) {
    res.push(place(sR, cx[0] - sR.w / 2, y));
    res.push(place(sL, cx[1] - sL.w / 2, y));
    y += sR.h + 12;
  } else y += 6;
  res.push(place(front, bx[0], y));
  res.push(place(back, bx[1], y));
  let ex = bx[1] + back.w + 16;
  const cols: Role[][] = [['hoodL', 'hoodR', 'collar'], ['pocket', 'cuffR', 'cuffL'], ['hemF']];
  for (const col of cols) {
    let ey = y;
    let cw = 0;
    for (const r of col) {
      const p = get(r);
      if (!p) continue;
      res.push(place(p, ex, ey));
      ey += p.h + 17;
      cw = Math.max(cw, p.w);
    }
    if (cw) ex += cw + 14;
  }
  return finish('outside', res);
}

function layoutIn(pat: Pattern): Layout {
  const get = (r: Role) => pat.inside.find((p) => p.role === r);
  const front = get('front')!, back = get('back')!;
  const gap = 8;
  const bx = [0, front.w + gap];
  const mid = front.w + gap / 2;
  const res: PlacedPiece[] = [];
  const y0 = 9;
  res.push(place(front, bx[0], y0));
  res.push(place(back, bx[1], y0));
  const label = get('label')!;
  res.push(place(label, mid - label.w / 2, y0 + 8));
  let y = y0 + front.h + 16;
  if (pat.bottom) {
    const waist = get('waist')!;
    res.push(place(waist, mid - waist.w / 2, y));
    return finish('inside', res);
  }
  const sR = get('sleeveR'), sL = get('sleeveL');
  if (sR && sL) {
    res.push(place(sR, bx[0] + front.w / 2 - sR.w / 2, y));
    res.push(place(sL, bx[1] + back.w / 2 - sL.w / 2, y));
    y += sR.h + 12;
  }
  const strips: Role[] = ['hemSR', 'hemSL', 'hemF', 'hemB'];
  for (const r of strips) {
    const p = get(r);
    if (!p) continue;
    res.push(place(p, mid - p.w / 2, y));
    y += p.h + 10; // room for the piece label
  }
  return finish('inside', res);
}

// map layers when switching garment: find piece under a layer in old layout
export function pieceAt(layout: Layout, x: number, y: number): PlacedPiece | null {
  for (let i = layout.pieces.length - 1; i >= 0; i--) {
    const p = layout.pieces[i];
    if (pointInPoly(x - p.ox, y - p.oy, p.poly)) return p;
  }
  return null;
}
