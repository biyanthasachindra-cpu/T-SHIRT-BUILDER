import { useSyncExternalStore } from 'react';
import { Doc, FACTORY, Layer, Settings, Side, Tool, Unit, ViewMode, DESIGN_KEYS, SCENE_KEYS } from './types';
import { getPattern, layoutFor, pieceAt } from './garments';

export interface User { name: string; email: string }
export type ModalName = null | 'garments' | 'help' | 'login' | 'catalog' | 'about' | 'tour';

export interface UI {
  view: ViewMode;
  tab: 'design' | 'scene';
  tool: Tool;
  unit: Unit;
  theme: 'dark' | 'light';
  lang: string;
  selectedId: string | null;
  zoom: number;
  panX: number;
  panY: number;
  fitTick: number;
  snap: boolean;
  leftCollapsed: boolean;
  cam: 'front' | 'back' | 'side' | null;
  resetTick: number;
  flat: boolean;
  quality: 'low' | 'balanced' | 'high';
  user: User | null;
  modal: ModalName;
  keyOpen: boolean;
  busyAt: number;
  toast: { id: number; msg: string; kind: 'ok' | 'err' } | null;
  menu: null | 'export' | 'addLayer' | 'quality' | 'shapes';
  progress: string | null;
}

interface State { doc: Doc; past: Doc[]; future: Doc[]; ui: UI }

const LS_DOC = 'bb_doc_v3';
const LS_UI = 'bb_ui_v3';
const LS_DEF = 'bb_defaults_v3';

let uid = 0;
export const newId = () => 'l' + Date.now().toString(36) + (uid++).toString(36);

// ------------------------------------------------------------------ demo artwork
function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
function sloganImage(): { src: string; ratio: number } {
  const c = makeCanvas(1000, 800);
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  const stack = 'Impact, Haettenschweiler, "Arial Narrow Bold", "Arial Black", sans-serif';
  const line = (txt: string, y: number, size: number, rot: number) => {
    g.save();
    g.font = `italic ${size}px ${stack}`;
    const w = g.measureText(txt).width;
    const sz = w > 920 ? (size * 920) / w : size;
    g.font = `italic ${sz}px ${stack}`;
    g.translate(500, y); g.rotate(rot);
    g.fillText(txt, 0, 0);
    g.restore();
  };
  line('BUILD IT.', 250, 300, -0.045);
  line('NOT', 450, 190, -0.02);
  line('GENERATE IT.', 690, 250, -0.035);
  // rough edges
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 1800; i++) {
    g.globalAlpha = Math.random() * 0.5;
    g.beginPath();
    g.arc(Math.random() * 1000, Math.random() * 800, Math.random() * 2.2, 0, Math.PI * 2);
    g.fill();
  }
  return { src: c.toDataURL('image/png'), ratio: 1000 / 800 };
}
function logoImage(): { src: string; ratio: number } {
  const c = makeCanvas(600, 240);
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff';
  g.fillRect(34, 70, 100, 100);
  g.fillStyle = '#000';
  g.fillRect(52, 92, 64, 56);
  g.fillStyle = '#fff';
  g.beginPath(); g.moveTo(52, 92); g.lineTo(70, 92); g.lineTo(84, 104); g.lineTo(98, 92); g.lineTo(116, 92); g.lineTo(116, 108); g.lineTo(102, 108); g.lineTo(102, 148); g.lineTo(66, 148); g.lineTo(66, 108); g.lineTo(52, 108); g.closePath(); g.fill();
  g.fillStyle = '#fff';
  g.font = 'bold 110px Helvetica, Arial, sans-serif';
  g.textBaseline = 'middle';
  g.fillText('Blank', 160, 122);
  return { src: c.toDataURL('image/png'), ratio: 600 / 240 };
}

function seedLayers(garmentId: string): Layer[] {
  const pat = getPattern(garmentId);
  const out = layoutFor(pat, 'outside');
  const inn = layoutFor(pat, 'inside');
  const f = out.pieces.find((p) => p.role === 'front')!;
  const sl = out.pieces.find((p) => p.role === 'sleeveL');
  const bi = inn.pieces.find((p) => p.role === 'back')!;
  const s = sloganImage();
  const l = logoImage();
  const slW = Math.min(f.w * 0.56, 30);
  const layers: Layer[] = [
    {
      id: newId(), kind: 'image', name: 'BUILD IT. NOT GENERATE IT.', side: 'outside', visible: true,
      x: f.ox + f.w / 2, y: f.oy + 24, w: slW, h: slW / s.ratio, rot: 0, opacity: 1, src: s.src,
    },
    {
      id: newId(), kind: 'image', name: 'BlankBuilder', side: 'outside', visible: true,
      x: sl ? sl.ox + sl.w * 0.5 - 1 : f.ox + f.w * 0.78, y: sl ? sl.oy + sl.h - 4 : f.oy + 8, w: 5.2, h: 5.2 / l.ratio, rot: 0, opacity: 1, src: l.src,
    },
    {
      id: newId(), kind: 'image', name: 'BlankBuilder', side: 'inside', visible: true,
      x: bi.ox + bi.w / 2, y: bi.oy + 3.2, w: 5.2, h: 5.2 / l.ratio, rot: 0, opacity: 1, src: l.src,
    },
  ];
  // list order = top of list is topmost layer
  return layers;
}

export function freshDoc(): Doc {
  return { garmentId: 'tee-crew', side: 'outside', layers: seedLayers('tee-crew'), settings: { ...loadDefaults() } };
}

function loadDefaults(): Settings {
  try {
    const raw = localStorage.getItem(LS_DEF);
    if (raw) return { ...FACTORY, ...JSON.parse(raw) };
  } catch { /* ignore */ }
  return { ...FACTORY };
}

function loadDoc(): Doc | null {
  try {
    const raw = localStorage.getItem(LS_DOC);
    if (!raw) return null;
    const d = JSON.parse(raw) as Doc;
    if (!d.garmentId || !d.layers) return null;
    d.settings = { ...FACTORY, ...d.settings };
    return d;
  } catch { return null; }
}
function loadUI(): Partial<UI> {
  try {
    const raw = localStorage.getItem(LS_UI);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}

const initialUI: UI = {
  view: 'split', tab: 'design', tool: 'select', unit: 'cm', theme: 'dark', lang: 'EN', selectedId: null,
  zoom: 1, panX: 0, panY: 0, fitTick: 1, snap: true, leftCollapsed: false, cam: 'front', resetTick: 0, flat: false,
  quality: 'balanced', user: null, modal: null, keyOpen: false, busyAt: 0, toast: null, menu: null, progress: null,
  ...loadUI(),
};
initialUI.modal = null; initialUI.menu = null; initialUI.progress = null; initialUI.toast = null; initialUI.selectedId = null;

let state: State = { doc: loadDoc() || freshDoc(), past: [], future: [], ui: initialUI };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
let saveTimer: number | undefined;
function persist() {
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    try {
      localStorage.setItem(LS_DOC, JSON.stringify(state.doc));
      const { theme, lang, unit, view, snap, quality, user } = state.ui;
      localStorage.setItem(LS_UI, JSON.stringify({ theme, lang, unit, view, snap, quality, user }));
    } catch { /* quota */ }
  }, 300);
}

export const getState = () => state;
export const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };
export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore(subscribe, () => sel(state));
}
export const useDoc = () => useStore((s) => s.doc);
export const useUI = () => useStore((s) => s.ui);

let lastKey = '';
let lastAt = 0;
export function setDoc(upd: (d: Doc) => Doc, coalesce?: string) {
  const next = upd(state.doc);
  if (next === state.doc) return;
  const now = Date.now();
  let past = state.past;
  if (coalesce && coalesce === lastKey && now - lastAt < 700) {
    // merge into previous history entry
  } else {
    past = [...state.past, state.doc].slice(-80);
  }
  lastKey = coalesce || '';
  lastAt = now;
  state = { ...state, doc: next, past, future: [], ui: { ...state.ui, busyAt: now } };
  persist();
  emit();
}
export function setSettings(p: Partial<Settings>, coalesce?: string) {
  setDoc((d) => ({ ...d, settings: { ...d.settings, ...p } }), coalesce ?? 's:' + Object.keys(p).join(','));
}
export function updateLayer(id: string, p: Partial<Layer>, coalesce?: string) {
  setDoc((d) => ({ ...d, layers: d.layers.map((l) => (l.id === id ? { ...l, ...p } : l)) }), coalesce ?? 'l:' + id + Object.keys(p).join(','));
}
export function setUI(p: Partial<UI>) {
  state = { ...state, ui: { ...state.ui, ...p } };
  if ('theme' in p || 'lang' in p || 'unit' in p || 'view' in p || 'snap' in p || 'quality' in p || 'user' in p) persist();
  emit();
}
export function undo() {
  if (!state.past.length) return;
  const prev = state.past[state.past.length - 1];
  state = { ...state, doc: prev, past: state.past.slice(0, -1), future: [state.doc, ...state.future], ui: { ...state.ui, busyAt: Date.now() } };
  lastKey = '';
  persist(); emit();
}
export function redo() {
  if (!state.future.length) return;
  const nxt = state.future[0];
  state = { ...state, doc: nxt, past: [...state.past, state.doc], future: state.future.slice(1), ui: { ...state.ui, busyAt: Date.now() } };
  lastKey = '';
  persist(); emit();
}
export function replaceDoc(d: Doc) {
  state = { ...state, doc: d, past: [...state.past, state.doc].slice(-80), future: [], ui: { ...state.ui, selectedId: null, fitTick: state.ui.fitTick + 1, busyAt: Date.now() } };
  lastKey = '';
  persist(); emit();
}
export function newProject() {
  replaceDoc({ garmentId: state.doc.garmentId, side: 'outside', layers: [], settings: { ...loadDefaults() } });
}

export function toast(msg: string, kind: 'ok' | 'err' = 'ok') {
  const id = Date.now() + Math.random();
  setUI({ toast: { id, msg, kind } });
  window.setTimeout(() => { if (state.ui.toast?.id === id) setUI({ toast: null }); }, 3200);
}

// ------------------------------------------------------------------ garment change (re-map layers to new layout)
export function changeGarment(id: string) {
  setDoc((d) => {
    if (d.garmentId === id) return d;
    const oldPat = getPattern(d.garmentId);
    const newPat = getPattern(id);
    const layers = d.layers.map((l) => {
      const oldL = layoutFor(oldPat, l.side);
      const newL = layoutFor(newPat, l.side);
      const pc = pieceAt(oldL, l.x, l.y);
      if (!pc) return l;
      const target = newL.pieces.find((p) => p.role === pc.role) || newL.pieces.find((p) => p.role === 'front');
      if (!target) return l;
      const rx = (l.x - pc.ox) / pc.w, ry = (l.y - pc.oy) / pc.h;
      return { ...l, x: target.ox + rx * target.w, y: target.oy + ry * target.h };
    });
    return { ...d, garmentId: id, layers };
  });
  setUI({ fitTick: state.ui.fitTick + 1, cam: 'front' });
}

// ------------------------------------------------------------------ defaults
export function saveDefaults(group: 'design' | 'scene') {
  const keys = group === 'design' ? DESIGN_KEYS : SCENE_KEYS;
  const cur = loadDefaults();
  const s = state.doc.settings;
  const next: Record<string, unknown> = { ...cur };
  keys.forEach((k) => { next[k] = s[k]; });
  localStorage.setItem(LS_DEF, JSON.stringify(next));
  toast('Saved as your default settings');
}
export function applyDefaults(group: 'design' | 'scene', factory = false) {
  const keys = group === 'design' ? DESIGN_KEYS : SCENE_KEYS;
  const base = factory ? FACTORY : loadDefaults();
  const p: Record<string, unknown> = {};
  keys.forEach((k) => { p[k] = base[k]; });
  if (factory) {
    try {
      const cur = JSON.parse(localStorage.getItem(LS_DEF) || '{}');
      keys.forEach((k) => delete cur[k]);
      localStorage.setItem(LS_DEF, JSON.stringify(cur));
    } catch { /* ignore */ }
  }
  setSettings(p as Partial<Settings>, 'defaults-' + Date.now());
  toast(factory ? 'Factory settings restored' : 'Saved defaults applied');
}
export function hasSavedDefaults() { return !!localStorage.getItem(LS_DEF); }

export function setSide(side: Side) {
  setDoc((d) => ({ ...d, side }));
  setUI({ selectedId: null, fitTick: state.ui.fitTick + 1 });
}
