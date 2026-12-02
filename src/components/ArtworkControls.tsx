import { useRef, useState, type MouseEvent as RMouseEvent, type PointerEvent as RPointerEvent } from 'react';
import { Select, SliderRow, Swatches, ToggleRow } from './ui';
import { Gradient, GradientStop, Layer, ShapeKind } from '../lib/types';
import { FONT_NAMES, ensureFont } from '../lib/fonts';
import { PLACE_PRESETS, placeLayer, resetCrop, trimEmpty, vectorizeLayer, upscaleLayer, restoreOriginal } from '../lib/actions';
import { updateLayer } from '../lib/store';
import { lineHeightOf } from '../lib/draw';

export const TEXTCOLORS = ['#ffffff', '#111111', '#e8d9a8', '#d63c3c', '#2f6fdb', '#3ea35f', '#f2b705'];
export const STOP_LIMIT = 5;

const SHAPE_OPTIONS: { id: ShapeKind; label: string }[] = [
  { id: 'rect', label: 'Rectangle' },
  { id: 'line', label: 'Line' },
  { id: 'circle', label: 'Circle' },
  { id: 'triangle', label: 'Triangle' },
  { id: 'star', label: 'Star' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'heart', label: 'Heart' },
];
const GRAD_TYPES = ['linear', 'radial', 'angle'] as const;
const GRAD_LABEL: Record<string, string> = { linear: 'Linear', radial: 'Radial', angle: 'Angle' };

function contrastStop(c: string) {
  const n = parseInt(c.replace('#', '').padEnd(6, '0').slice(0, 6), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6 ? '#111111' : '#ffffff';
}

/** Solid / gradient colour editor with draggable stops (up to 5). */
export function GradientEditor({ solid, onSolid, grad, onGrad }: {
  solid: string; onSolid: (c: string) => void; grad: Gradient | null | undefined; onGrad: (g: Gradient | null) => void;
}) {
  const [sel, setSel] = useState(0);
  const bar = useRef<HTMLDivElement>(null);
  const isGrad = !!grad && grad.stops.length >= 2;
  const setMode = (m: 'solid' | 'gradient') => {
    if (m === 'solid') { onGrad(null); return; }
    onGrad({ type: 'linear', angle: 90, stops: [{ pos: 0, color: solid }, { pos: 1, color: contrastStop(solid) }] });
    setSel(0);
  };
  const stops = grad?.stops ?? [];
  const setStops = (next: GradientStop[]) => grad && onGrad({ ...grad, stops: next });
  const posFromX = (clientX: number) => {
    const r = bar.current!.getBoundingClientRect();
    return Math.min(1, Math.max(0, (clientX - r.left) / r.width));
  };
  const addStop = (e: RMouseEvent) => {
    if (!grad || stops.length >= STOP_LIMIT) return;
    const pos = posFromX(e.clientX);
    const next = [...stops, { pos, color: contrastStop(solid) }].sort((a, b) => a.pos - b.pos);
    setStops(next);
    setSel(next.findIndex((s) => s.pos === pos));
  };
  const startDrag = (i: number) => (e: RPointerEvent) => {
    e.stopPropagation();
    setSel(i);
    const move = (ev: PointerEvent) => {
      if (!grad) return;
      const r = bar.current!.getBoundingClientRect();
      // dragging well below or above the bar removes the stop (keeps at least 2)
      if ((ev.clientY < r.top - 30 || ev.clientY > r.bottom + 30) && stops.length > 2) {
        setStops(stops.filter((_, k) => k !== i)); setSel(0); window.removeEventListener('pointermove', move); return;
      }
      const cur = grad.stops;
      setStops(cur.map((s, k) => (k === i ? { ...s, pos: posFromX(ev.clientX) } : s)));
    };
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };
  const cssBar = isGrad ? `linear-gradient(90deg, ${[...stops].sort((a, b) => a.pos - b.pos).map((s) => `${s.color} ${s.pos * 100}%`).join(', ')})` : 'none';
  const cur = stops[sel];
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between">
        <span className="text-[12.5px] text-[var(--muted)]">Colour</span>
        <div className="seg">
          <button className={!isGrad ? 'on' : ''} onClick={() => setMode('solid')}>Solid</button>
          <button className={isGrad ? 'on' : ''} onClick={() => setMode('gradient')}>Gradient</button>
        </div>
      </div>
      {!isGrad && <Swatches colors={TEXTCOLORS} value={solid} onChange={onSolid} />}
      {isGrad && grad && (
        <>
          <div className="flex items-center gap-2">
            <Select value={grad.type} options={[...GRAD_TYPES]} render={(v) => GRAD_LABEL[v] || v} onChange={(v) => onGrad({ ...grad, type: v as Gradient['type'] })} width={130} />
          </div>
          {grad.type !== 'radial' && (
            <SliderRow label="Angle" value={grad.angle} min={0} max={360} step={1} onChange={(v) => onGrad({ ...grad, angle: v })} format={(v) => Math.round(v) + '°'} />
          )}
          <div
            ref={bar}
            onClick={addStop}
            className="relative mt-2 h-7 cursor-copy rounded-lg border border-[var(--border)]"
            style={{ background: cssBar }}
            title="Click the bar to add a colour (up to 5). Drag a marker away from the bar to remove it."
          >
            {stops.map((s, i) => (
              <button
                key={i}
                onPointerDown={startDrag(i)}
                onClick={(e) => e.stopPropagation()}
                className="absolute top-[-5px] h-[38px] w-[14px] -translate-x-1/2 rounded-[4px] border-2 p-0"
                style={{ left: `${s.pos * 100}%`, background: s.color, borderColor: i === sel ? 'var(--accent-text)' : '#fff' }}
                aria-label={`Colour stop ${i + 1}`}
              />
            ))}
          </div>
          <div className="text-[11.5px] text-[var(--muted)]">Click under the bar to add a colour (up to {STOP_LIMIT}). Drag a marker away from the bar to remove it.</div>
          {cur && (
            <>
              <Swatches colors={TEXTCOLORS} value={cur.color} onChange={(c) => setStops(stops.map((s, k) => (k === sel ? { ...s, color: c } : s)))} />
              {stops.length > 2 && <button className="chip self-start" onClick={() => { setStops(stops.filter((_, k) => k !== sel)); setSel(0); }}>Remove colour</button>}
            </>
          )}
        </>
      )}
    </div>
  );
}

type SetFn = (p: Partial<Layer>, key?: string) => void;

export function TextControls({ l, setText }: { l: Layer; setText: (p: Partial<Layer>) => void }) {
  const pickFont = (f: string) => {
    setText({ font: f });
    ensureFont(f, !!l.bold).then(() => setText({ font: f }));
  };
  return (
    <div className="mb-2.5 flex flex-col gap-2.5">
      <Select value={l.font || 'Inter'} options={FONT_NAMES} onChange={pickFont} width={220} />
      <SliderRow label="Size" value={l.size || 6} min={1} max={40} step={0.5} onChange={(v) => setText({ size: v })} format={(v) => v.toFixed(1) + ' cm'} />
      <SliderRow label="Line height" value={lineHeightOf(l)} min={0.8} max={2.5} step={0.05} onChange={(v) => setText({ lineHeight: v })} format={(v) => v.toFixed(2)} />
      <SliderRow label="Letter spacing" value={l.letterSpacing || 0} min={-0.1} max={0.5} step={0.01} onChange={(v) => setText({ letterSpacing: v })} format={(v) => Math.round(v * 100) + '%'} />
      <GradientEditor
        solid={l.color || '#ffffff'}
        onSolid={(c) => updateLayer(l.id, { color: c, grad: null }, 'col:' + l.id)}
        grad={l.grad}
        onGrad={(g) => updateLayer(l.id, { grad: g }, 'grad:' + l.id)}
      />
      <SliderRow label="Outline" value={l.outline || 0} min={0} max={1.2} step={0.05} onChange={(v) => setText({ outline: v })} format={(v) => v.toFixed(2)} />
      {!!l.outline && (
        <>
          <Swatches colors={['#000000', '#ffffff', '#d63c3c']} value={l.stroke || '#000000'} onChange={(c) => updateLayer(l.id, { stroke: c }, 'stk:' + l.id)} />
          <ToggleRow label="Dashed outline" on={!!l.dashed} onChange={(v) => updateLayer(l.id, { dashed: v })} />
        </>
      )}
    </div>
  );
}

export function ShapeControls({ l, set }: { l: Layer; set: SetFn }) {
  const outlineOnly = l.fill === 'none';
  return (
    <div className="mb-2.5 flex flex-col gap-2.5">
      <Select value={l.shape || 'rect'} options={SHAPE_OPTIONS.map((o) => o.id)} render={(v) => SHAPE_OPTIONS.find((o) => o.id === v)?.label || v} onChange={(s) => set({ shape: s as ShapeKind })} width={160} />
      <ToggleRow label="Outline only" on={outlineOnly} onChange={(v) => set({ fill: v ? 'none' : '#ffffff', ...(v ? {} : { grad: null }), strokeW: v && !l.strokeW ? 0.1 : l.strokeW })} />
      {!outlineOnly && (
        <GradientEditor
          solid={l.fill && l.fill !== 'none' ? l.fill : '#ffffff'}
          onSolid={(c) => set({ fill: c, grad: null }, 'fill:' + l.id)}
          grad={l.grad}
          onGrad={(g) => set({ grad: g }, 'grad:' + l.id)}
        />
      )}
      <SliderRow label="Thickness" value={(l.strokeW || 0) * 10} min={0} max={20} step={0.1} onChange={(v) => set({ strokeW: v / 10 }, 'sw:' + l.id)} format={(v) => v.toFixed(1) + ' mm'} />
      {!!l.strokeW && (
        <>
          <Swatches colors={['#000000', '#ffffff', '#d63c3c', '#2f6fdb']} value={l.stroke || '#000000'} onChange={(c) => set({ stroke: c }, 'stk:' + l.id)} />
          <ToggleRow label="Dashed" on={!!l.dashed} onChange={(v) => set({ dashed: v })} />
        </>
      )}
    </div>
  );
}

export function ImageControls({ l }: { l: Layer }) {
  const c = l.crop || { l: 0, r: 0, t: 0, b: 0 };
  const setCrop = (k: keyof typeof c, v: number) => updateLayer(l.id, { crop: { ...c, [k]: v } }, 'crop:' + l.id + k);
  const reset = () => { updateLayer(l.id, { tint: null, invert: false, hue: 0, sat: 100 }, 'colors:' + l.id); };
  return (
    <div className="mb-2.5 flex flex-col gap-2.5">
      <ToggleRow label="Invert colours" on={!!l.invert} onChange={(v) => updateLayer(l.id, { invert: v })} />
      <SliderRow label="Hue" value={l.hue || 0} min={-180} max={180} step={1} onChange={(v) => updateLayer(l.id, { hue: v }, 'hue:' + l.id)} format={(v) => Math.round(v) + '°'} />
      <SliderRow label="Saturation" value={l.sat ?? 100} min={0} max={200} step={1} onChange={(v) => updateLayer(l.id, { sat: v }, 'sat:' + l.id)} format={(v) => Math.round(v) + '%'} />
      <div className="text-[12.5px] text-[var(--muted)]">Fill with colour</div>
      <Swatches colors={TEXTCOLORS} value={l.tint || '#ffffff'} onChange={(col) => updateLayer(l.id, { tint: col }, 'tint:' + l.id)} />
      <div className="flex flex-wrap gap-2">
        <button className="chip" onClick={reset}>Reset colours</button>
        <button className="chip" onClick={() => trimEmpty(l.id)}>Trim empty edges</button>
        <button className="chip" onClick={() => resetCrop(l.id)}>Reset crop</button>
      </div>
      <div className="text-[12.5px] text-[var(--muted)]">Crop (removes from each edge)</div>
      <SliderRow label="Top" value={c.t * 100} min={0} max={90} step={0.5} onChange={(v) => setCrop('t', v / 100)} format={(v) => Math.round(v) + '%'} />
      <SliderRow label="Bottom" value={c.b * 100} min={0} max={90} step={0.5} onChange={(v) => setCrop('b', v / 100)} format={(v) => Math.round(v) + '%'} />
      <SliderRow label="Left" value={c.l * 100} min={0} max={90} step={0.5} onChange={(v) => setCrop('l', v / 100)} format={(v) => Math.round(v) + '%'} />
      <SliderRow label="Right" value={c.r * 100} min={0} max={90} step={0.5} onChange={(v) => setCrop('r', v / 100)} format={(v) => Math.round(v) + '%'} />
      <div className="flex flex-wrap gap-2">
        <button className={'chip' + (l.halftone ? ' on' : '')} onClick={() => updateLayer(l.id, { halftone: !l.halftone }, 'ht:' + l.id)} title="Dot screen print effect">Halftone</button>
        <button className={'chip' + (l.vector ? ' on' : '')} onClick={() => vectorizeLayer(l.id)} title="Trace to flat colour areas (SVG)">Vectorize</button>
        <button className="chip" onClick={() => upscaleLayer(l.id, 2)} title="Resample to 2× the pixels">Upscale 2×</button>
        <button className="chip" onClick={() => upscaleLayer(l.id, 4)} title="Resample to 4× the pixels">Upscale 4×</button>
        <button className="chip" disabled={!l.base} onClick={() => restoreOriginal(l.id)}>Restore original</button>
        <button className={'chip' + (l.wrap ? ' on' : '')} onClick={() => updateLayer(l.id, { wrap: !l.wrap }, 'wrap:' + l.id)} title="Let the artwork run across seams">Wrap over seams</button>
      </div>
    </div>
  );
}

export function PlaceControls({ l }: { l: Layer }) {
  return (
    <div className="mb-2.5 flex flex-col gap-2">
      <div className="text-[12.5px] text-[var(--muted)]">Place at</div>
      <div className="flex flex-wrap gap-1.5">
        {PLACE_PRESETS.map((p) => (
          <button key={p.id} className="chip" onClick={() => placeLayer(l.id, p.id)}>{p.label}</button>
        ))}
      </div>
    </div>
  );
}
