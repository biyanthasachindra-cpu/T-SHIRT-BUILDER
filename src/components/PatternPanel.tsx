import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Icon, Segmented } from './ui';
import { getState, setDoc, setSide, setUI, updateLayer, useDoc, useUI } from '../lib/store';
import { getPattern, layoutFor, pieceAt } from '../lib/garments';
import { drawLayout, fromUnit, layerCorners, layerHit, onImageLoaded, textBox, toUnit } from '../lib/draw';
import { addImage, addImageFromFile, addShape, addText } from '../lib/actions';
import { useT } from '../lib/i18n';
import type { Layer, ShapeKind, Unit } from '../lib/types';

const RL = 30; // left ruler width
const RT = 24; // top ruler height
const BASE = 2.5; // px per cm at 100%
const SHAPES: ShapeKind[] = ['rect', 'rounded', 'circle', 'triangle', 'diamond', 'star', 'heart', 'line'];

type Drag =
  | { mode: 'pan'; sx: number; sy: number; px: number; py: number }
  | { mode: 'move'; id: string; dx: number; dy: number; key: string }
  | { mode: 'scale'; id: string; d0: number; w0: number; h0: number; s0: number; key: string }
  | { mode: 'rotate'; id: string; key: string };

function cssVar(name: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

export default function PatternPanel() {
  const doc = useDoc();
  const ui = useUI();
  const t = useT();
  const wrap = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const drag = useRef<Drag | null>(null);
  const guide = useRef<{ x?: number } | null>(null);
  const space = useRef(false);
  const raf = useRef(0);
  const [cursor, setCursor] = useState('default');

  const pat = useMemo(() => getPattern(doc.garmentId), [doc.garmentId]);
  const layout = useMemo(() => layoutFor(pat, doc.side), [pat, doc.side]);
  const scale = BASE * ui.zoom;
  const ox = RL + ui.panX, oy = RT + ui.panY;

  // ------------------------------------------------------------------ sizing
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  // ------------------------------------------------------------------ fit
  useEffect(() => {
    if (size.w < 50) return;
    // leave room for the floating tool rail (left) and zoom bar (bottom) like the reference
    const aw = size.w - RL - 150, ah = size.h - RT - 170;
    const z = Math.max(0.15, Math.min(4, Math.min(aw / (layout.w * BASE), ah / (layout.h * BASE))));
    const sc = BASE * z;
    const cx = RL + (size.w - RL) / 2 + 24, cy = RT + (size.h - RT) / 2 - 10;
    setUI({ zoom: z, panX: cx - RL - (layout.x + layout.w / 2) * sc, panY: cy - RT - (layout.y + layout.h / 2) * sc });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ui.fitTick, size.w > 50, doc.garmentId, doc.side]);

  // ------------------------------------------------------------------ drawing
  const draw = useCallback(() => {
    const c = cv.current;
    if (!c || size.w < 10) return;
    const dpr = window.devicePixelRatio || 1;
    if (c.width !== Math.round(size.w * dpr) || c.height !== Math.round(size.h * dpr)) { c.width = Math.round(size.w * dpr); c.height = Math.round(size.h * dpr); }
    const g = c.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const dark = ui.theme === 'dark';
    g.fillStyle = cssVar('--canvas') || '#1c1e1d';
    g.fillRect(0, 0, size.w, size.h);
    g.save();
    g.beginPath(); g.rect(RL, RT, size.w - RL, size.h - RT); g.clip();
    // dotted grid
    if (ui.snap) {
      const steps = [1, 5, 10, 25, 50, 100];
      const step = steps.find((s) => s * scale >= 15) || 100;
      g.fillStyle = dark ? 'rgba(255,255,255,0.13)' : 'rgba(0,0,0,0.16)';
      const x0 = Math.floor((RL - ox) / scale / step) * step, y0 = Math.floor((RT - oy) / scale / step) * step;
      for (let x = x0; x * scale + ox < size.w; x += step) for (let y = y0; y * scale + oy < size.h; y += step) g.fillRect(x * scale + ox - 0.75, y * scale + oy - 0.75, 1.5, 1.5);
    }
    g.save();
    g.translate(ox, oy);
    g.scale(scale, scale);
    drawLayout(g, layout, doc.settings, doc.layers, { scale, unit: ui.unit, theme: ui.theme });
    if (guide.current?.x !== undefined) {
      g.strokeStyle = '#ff5fa2'; g.lineWidth = 1 / scale; g.setLineDash([4 / scale, 3 / scale]);
      g.beginPath(); g.moveTo(guide.current.x, layout.y - 4); g.lineTo(guide.current.x, layout.y + layout.h + 4); g.stroke(); g.setLineDash([]);
    }
    g.restore();
    // selection
    const sel = doc.layers.find((l) => l.id === ui.selectedId && l.side === doc.side);
    if (sel) {
      const pts = layerCorners(sel).map((p) => ({ x: p.x * scale + ox, y: p.y * scale + oy }));
      g.strokeStyle = '#7fd6a4'; g.lineWidth = 1.5;
      g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.stroke();
      const top = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      const cxs = sel.x * scale + ox, cys = sel.y * scale + oy;
      const vx = top.x - cxs, vy = top.y - cys, vl = Math.hypot(vx, vy) || 1;
      const rh = { x: top.x + (vx / vl) * 24, y: top.y + (vy / vl) * 24 };
      g.beginPath(); g.moveTo(top.x, top.y); g.lineTo(rh.x, rh.y); g.stroke();
      g.fillStyle = '#7fd6a4'; g.beginPath(); g.arc(rh.x, rh.y, 5.5, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff';
      for (const p of pts) { g.fillRect(p.x - 4.5, p.y - 4.5, 9, 9); g.strokeRect(p.x - 4.5, p.y - 4.5, 9, 9); }
    }
    g.restore();
    // rulers
    g.fillStyle = cssVar('--ruler') || '#202322';
    g.fillRect(0, 0, size.w, RT); g.fillRect(0, 0, RL, size.h);
    g.strokeStyle = dark ? '#343a37' : '#cfd6d2'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(RL + 0.5, 0); g.lineTo(RL + 0.5, size.h); g.moveTo(0, RT + 0.5); g.lineTo(size.w, RT + 0.5); g.stroke();
    const nice = [1, 2, 5, 10, 25, 50, 100, 250, 500, 1000, 2500];
    const unitPx = fromUnit(1, ui.unit) * scale; // px per displayed unit
    const major = nice.find((n) => n * unitPx >= 62) || 2500;
    const minor = major / 5;
    g.fillStyle = dark ? '#a2ada8' : '#5b6661';
    g.font = '10.5px Inter, system-ui, sans-serif';
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    const vx0 = (RL - ox) / unitPx, vx1 = (size.w - ox) / unitPx;
    g.save(); g.beginPath(); g.rect(RL, 0, size.w, RT); g.clip();
    for (let v = Math.floor(vx0 / minor) * minor; v <= vx1; v += minor) {
      const x = Math.round(v * unitPx + ox) + 0.5;
      const isMajor = Math.abs(v / major - Math.round(v / major)) < 1e-6;
      g.strokeStyle = dark ? '#596460' : '#9aa5a0';
      g.beginPath(); g.moveTo(x, RT); g.lineTo(x, RT - (isMajor ? 10 : 5)); g.stroke();
      if (isMajor) g.fillText(String(Math.round(v * 100) / 100), x + 4, 9);
    }
    g.restore();
    g.save(); g.beginPath(); g.rect(0, RT, RL, size.h); g.clip();
    const vy0 = (RT - oy) / unitPx, vy1 = (size.h - oy) / unitPx;
    for (let v = Math.floor(vy0 / minor) * minor; v <= vy1; v += minor) {
      const y = Math.round(v * unitPx + oy) + 0.5;
      const isMajor = Math.abs(v / major - Math.round(v / major)) < 1e-6;
      g.strokeStyle = dark ? '#596460' : '#9aa5a0';
      g.beginPath(); g.moveTo(RL, y); g.lineTo(RL - (isMajor ? 10 : 5), y); g.stroke();
      if (isMajor) { g.save(); g.translate(9, y + 4); g.rotate(-Math.PI / 2); g.textAlign = 'left'; g.fillText(String(Math.round(v * 100) / 100), 0, 0); g.restore(); }
    }
    g.restore();
    g.fillStyle = dark ? '#a2ada8' : '#5b6661'; g.textAlign = 'center'; g.fillText(ui.unit, RL / 2, RT / 2 + 1);
  }, [size, ui.theme, ui.unit, ui.snap, ui.selectedId, scale, ox, oy, layout, doc]);

  useEffect(() => {
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(draw);
  });
  useEffect(() => {
    const off = onImageLoaded(() => { cancelAnimationFrame(raf.current); raf.current = requestAnimationFrame(draw); });
    return () => { off(); };
  }, [draw]);

  // ------------------------------------------------------------------ wheel zoom / pan
  useEffect(() => {
    const el = cv.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const st = getState().ui;
      const r = el.getBoundingClientRect();
      if (e.shiftKey && !e.ctrlKey) { setUI({ panX: st.panX - (e.deltaY || e.deltaX), }); return; }
      if (!e.ctrlKey && Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.5) { setUI({ panX: st.panX - e.deltaX }); return; }
      const k = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0017));
      const z = Math.max(0.1, Math.min(8, st.zoom * k));
      const kk = z / st.zoom;
      const cx = e.clientX - r.left, cy = e.clientY - r.top;
      const ox0 = RL + st.panX, oy0 = RT + st.panY;
      setUI({ zoom: z, panX: cx - (cx - ox0) * kk - RL, panY: cy - (cy - oy0) * kk - RT });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  // space = temporary hand tool
  useEffect(() => {
    const kd = (e: KeyboardEvent) => { if (e.code === 'Space' && !(e.target as HTMLElement).closest('input,textarea,select')) { space.current = true; } };
    const ku = (e: KeyboardEvent) => { if (e.code === 'Space') space.current = false; };
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
    return () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); };
  }, []);

  // ------------------------------------------------------------------ pointer
  const toCm = (e: { clientX: number; clientY: number }) => {
    const r = cv.current!.getBoundingClientRect();
    return { sx: e.clientX - r.left, sy: e.clientY - r.top, x: (e.clientX - r.left - ox) / scale, y: (e.clientY - r.top - oy) / scale };
  };

  const handleAt = (sel: Layer, sx: number, sy: number): 'rotate' | 'scale' | null => {
    const pts = layerCorners(sel).map((p) => ({ x: p.x * scale + ox, y: p.y * scale + oy }));
    const top = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
    const cxs = sel.x * scale + ox, cys = sel.y * scale + oy;
    const vx = top.x - cxs, vy = top.y - cys, vl = Math.hypot(vx, vy) || 1;
    const rh = { x: top.x + (vx / vl) * 24, y: top.y + (vy / vl) * 24 };
    if (Math.hypot(sx - rh.x, sy - rh.y) < 10) return 'rotate';
    for (const p of pts) if (Math.abs(sx - p.x) < 9 && Math.abs(sy - p.y) < 9) return 'scale';
    return null;
  };

  const onDown = (e: React.PointerEvent) => {
    if (e.button === 2) return;
    const p = toCm(e);
    if (p.sx < RL || p.sy < RT) return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    const st = getState();
    if (ui.tool === 'hand' || space.current || e.button === 1) {
      drag.current = { mode: 'pan', sx: e.clientX, sy: e.clientY, px: st.ui.panX, py: st.ui.panY };
      setCursor('grabbing');
      return;
    }
    const sel = st.doc.layers.find((l) => l.id === st.ui.selectedId && l.side === st.doc.side && l.visible);
    const key = 'drag:' + Date.now();
    if (sel) {
      const h = handleAt(sel, p.sx, p.sy);
      if (h === 'rotate') { drag.current = { mode: 'rotate', id: sel.id, key }; return; }
      if (h === 'scale') {
        drag.current = { mode: 'scale', id: sel.id, d0: Math.hypot(p.x - sel.x, p.y - sel.y) || 1, w0: sel.w, h0: sel.h, s0: sel.size || 0, key };
        return;
      }
    }
    const hit = st.doc.layers.find((l) => l.visible && l.side === st.doc.side && layerHit(l, p.x, p.y, 3 / scale));
    if (hit) {
      setUI({ selectedId: hit.id });
      drag.current = { mode: 'move', id: hit.id, dx: p.x - hit.x, dy: p.y - hit.y, key };
    } else {
      setUI({ selectedId: null });
      drag.current = { mode: 'pan', sx: e.clientX, sy: e.clientY, px: st.ui.panX, py: st.ui.panY };
    }
  };

  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    const p = toCm(e);
    if (!d) {
      // hover cursor
      if (ui.tool === 'hand' || space.current) { setCursor('grab'); return; }
      const sel = doc.layers.find((l) => l.id === ui.selectedId && l.side === doc.side);
      if (sel) { const h = handleAt(sel, p.sx, p.sy); if (h) { setCursor(h === 'rotate' ? 'alias' : 'nwse-resize'); return; } }
      const hit = doc.layers.some((l) => l.visible && l.side === doc.side && layerHit(l, p.x, p.y, 3 / scale));
      setCursor(hit ? 'move' : 'default');
      return;
    }
    if (d.mode === 'pan') { setUI({ panX: d.px + e.clientX - d.sx, panY: d.py + e.clientY - d.sy }); return; }
    const l = getState().doc.layers.find((x) => x.id === d.id);
    if (!l) return;
    if (d.mode === 'move') {
      let x = p.x - d.dx, y = p.y - d.dy;
      guide.current = null;
      if (getState().ui.snap) {
        const pc = pieceAt(layout, x, y);
        if (pc) {
          const cx = pc.ox + pc.w / 2;
          if (Math.abs(x - cx) < 7 / scale) { x = cx; guide.current = { x: cx }; }
        }
      }
      updateLayer(l.id, { x, y }, d.key);
    } else if (d.mode === 'scale') {
      const k = Math.max(0.05, (Math.hypot(p.x - l.x, p.y - l.y) || 1) / d.d0);
      if (l.kind === 'text') {
        const size = Math.max(0.5, d.s0 * k);
        const b = textBox({ ...l, size });
        updateLayer(l.id, { size, w: b.w, h: b.h }, d.key);
      } else updateLayer(l.id, { w: Math.max(0.3, d.w0 * k), h: Math.max(0.3, d.h0 * k) }, d.key);
    } else if (d.mode === 'rotate') {
      let a = (Math.atan2(p.y - l.y, p.x - l.x) * 180) / Math.PI + 90;
      a = ((a + 180) % 360 + 360) % 360 - 180;
      if (e.shiftKey || Math.abs(a % 15) < 3.5 || Math.abs(a % 15) > 11.5) a = Math.round(a / 15) * 15;
      updateLayer(l.id, { rot: a }, d.key);
    }
  };

  const onUp = () => {
    drag.current = null;
    guide.current = null;
    setCursor(ui.tool === 'hand' ? 'grab' : 'default');
    cancelAnimationFrame(raf.current); raf.current = requestAnimationFrame(draw);
  };

  const onDouble = (e: React.MouseEvent) => {
    const p = toCm(e);
    const hit = doc.layers.find((l) => l.visible && l.side === doc.side && layerHit(l, p.x, p.y));
    if (hit?.kind === 'text') { setUI({ selectedId: hit.id, tab: 'design' }); setTimeout(() => window.dispatchEvent(new Event('bb-focus-text')), 60); }
  };

  const onDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    const p = toCm(e);
    for (const f of Array.from(e.dataTransfer.files)) await addImageFromFile(f, f.name, { x: p.x, y: p.y });
  };

  // ------------------------------------------------------------------ zoom helpers
  const zoomBy = (k: number) => {
    const st = getState().ui;
    const z = Math.max(0.1, Math.min(8, st.zoom * k));
    const kk = z / st.zoom;
    const cx = RL + (size.w - RL) / 2, cy = RT + (size.h - RT) / 2;
    setUI({ zoom: z, panX: cx - (cx - (RL + st.panX)) * kk - RL, panY: cy - (cy - (RT + st.panY)) * kk - RT });
  };

  const unitBtn = (u: Unit) => (
    <button key={u} className={'tool txt ' + (ui.unit === u ? 'on' : '')} onClick={() => setUI({ unit: u })} title={u === 'mm' ? 'Millimetres' : u === 'cm' ? 'Centimetres' : 'Inches'}>{u}</button>
  );

  const nPieces = layout.pieces.length;
  void toUnit; void setDoc;

  return (
    <section className="relative flex min-w-0 flex-1 flex-col bg-[var(--panel)]">
      <div className="flex h-[52px] shrink-0 items-center justify-between gap-2 px-4">
        <div className="flex items-baseline gap-3 overflow-hidden">
          <div className="panel-title whitespace-nowrap">{t('Sewing pattern')}</div>
          <div className="whitespace-nowrap text-[13px] text-[var(--muted)]">{nPieces} {t('pieces')}</div>
        </div>
        <Segmented value={doc.side} onChange={setSide} options={[{ id: 'outside', label: t('Outside') }, { id: 'inside', label: t('Inside') }]} />
      </div>
      <div ref={wrap} className="relative min-h-0 flex-1 overflow-hidden" onDragOver={(e) => e.preventDefault()} onDrop={onDrop}>
        <canvas
          ref={cv}
          className="absolute inset-0 h-full w-full touch-none"
          style={{ width: size.w, height: size.h, cursor }}
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onDoubleClick={onDouble}
          onContextMenu={(e) => e.preventDefault()}
        />
        {/* tools */}
        <div className="absolute left-[44px] top-[40px] flex flex-col gap-2.5">
          <div className="tool-card flex flex-col gap-1">
            <button className={'tool ' + (ui.tool === 'select' ? 'on' : '')} title={t('Select') + ' (V)'} onClick={() => setUI({ tool: 'select' })}><Icon n="cursor" s={18} /></button>
            <button className={'tool ' + (ui.tool === 'hand' ? 'on' : '')} title={t('Pan') + ' (H)'} onClick={() => setUI({ tool: 'hand' })}><Icon n="hand" s={19} /></button>
            <button className="tool" title={t('Image') + ' (I)'} onClick={addImage}><Icon n="image" s={19} /></button>
            <button className="tool" title={t('Text') + ' (T)'} onClick={() => addText()}><Icon n="type" s={19} /></button>
            <div className="relative">
              <button className={'tool ' + (ui.menu === 'shapes' ? 'on' : '')} title={t('Shape') + ' (S)'} onClick={() => setUI({ menu: ui.menu === 'shapes' ? null : 'shapes' })}><Icon n="square" s={19} /></button>
              {ui.menu === 'shapes' && (
                <div className="tool-card absolute left-[52px] top-0 z-20 grid w-[150px] grid-cols-4 gap-1">
                  {SHAPES.map((s) => (
                    <button key={s} className="tool !h-8 !w-8" title={s} onClick={() => { addShape(s); setUI({ menu: null }); }}><Icon n={s} s={17} /></button>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="tool-card flex flex-col gap-1">{(['mm', 'cm', 'in'] as Unit[]).map(unitBtn)}</div>
        </div>
        {/* zoom bar */}
        <div className="float-bar absolute bottom-3.5 left-1/2 -translate-x-1/2 gap-1">
          <button className="ibtn" title="Zoom out (-)" onClick={() => zoomBy(1 / 1.25)}><Icon n="minus" s={18} /></button>
          <button className="h-8 min-w-[58px] rounded-lg border-0 bg-transparent text-[14px] font-medium tabular-nums hover:bg-[var(--panel2)]" title="Reset to 100%" onClick={() => { const z = 1; const k = z / ui.zoom; const cx = RL + (size.w - RL) / 2, cy = RT + (size.h - RT) / 2; setUI({ zoom: z, panX: cx - (cx - ox) * k - RL, panY: cy - (cy - oy) * k - RT }); }}>{Math.round(ui.zoom * 100)}%</button>
          <button className="ibtn" title="Zoom in (+)" onClick={() => zoomBy(1.25)}><Icon n="plus" s={18} /></button>
          <div className="mx-1 h-5 w-px bg-[var(--border)]" />
          <button className="h-8 rounded-lg border-0 bg-transparent px-3 text-[14px] font-semibold hover:bg-[var(--panel2)]" title="Fit all pieces (0)" onClick={() => setUI({ fitTick: ui.fitTick + 1 })}>{t('Fit')}</button>
          <div className="mx-1 h-5 w-px bg-[var(--border)]" />
          <button className={'ibtn ' + (ui.snap ? 'on' : '')} title="Grid & snapping" onClick={() => setUI({ snap: !ui.snap })}><Icon n="grid" s={17} /></button>
        </div>
      </div>
    </section>
  );
}
