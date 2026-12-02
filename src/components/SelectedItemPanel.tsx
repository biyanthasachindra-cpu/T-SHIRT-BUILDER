// Floating "Selected item" panel shown over the 3D preview (as in the reference app).
// Every control here calls an existing action; server features are shown disabled.
import { useState } from 'react';
import { Icon, SliderRow, ToggleRow } from './ui';
import { useDoc, useUI, setUI, updateLayer } from '../lib/store';
import { PLACE_PRESETS, placeLayer, deleteLayer, duplicateLayer, resetCrop, trimEmpty, vectorizeLayer, upscaleLayer, restoreOriginal } from '../lib/actions';
import { TEXTCOLORS } from './ArtworkControls';
import { Swatches } from './ui';

export default function SelectedItemPanel() {
  const doc = useDoc();
  const ui = useUI();
  const [open, setOpen] = useState(true);
  const [cropOpen, setCropOpen] = useState(false);
  const l = doc.layers.find((x) => x.id === ui.selectedId);
  if (!l) return null;
  const isImage = l.kind === 'image';
  const c = l.crop || { l: 0, r: 0, t: 0, b: 0 };
  const setCrop = (k: keyof typeof c, v: number) => updateLayer(l.id, { crop: { ...c, [k]: v } }, 'crop:' + l.id + k);
  const btn = 'chip justify-center';

  return (
    <div className="absolute left-3 top-14 z-10 w-[260px] max-h-[calc(100%-140px)] overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--panel)]/95 p-3 text-[13px] shadow-xl backdrop-blur">
      <button className="mb-2 flex w-full items-center justify-between text-[13.5px] font-bold" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span>Selected item</span>
        <span className={'transition ' + (open ? '' : '-rotate-90')}><Icon n="chevDown" s={16} /></span>
      </button>
      {open && (
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-3 gap-1.5">
            <button className={btn} onClick={() => updateLayer(l.id, { flipX: !l.flipX })}>Mirror</button>
            {isImage ? <button className={btn} onClick={() => updateLayer(l.id, { invert: !l.invert })}>Invert</button> : <span />}
            {isImage ? <button className={btn + (cropOpen ? ' on' : '')} onClick={() => setCropOpen((o) => !o)}>Crop</button> : <span />}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button className={btn} onClick={() => duplicateLayer(l.id)}>Copy</button>
            <button className={btn + ' !text-red-400'} onClick={() => deleteLayer(l.id)}>Delete</button>
          </div>
          {isImage && (
            <>
              <div className="grid grid-cols-2 gap-1.5">
                <button className={btn + (l.vector ? ' on' : '')} onClick={() => vectorizeLayer(l.id)} title="Trace to flat colour areas (SVG)">Vectorize</button>
                <button className={btn + (l.upscale && l.upscale > 1 ? ' on' : '')} onClick={() => upscaleLayer(l.id, 2)} title="Resample to 2× the pixels">Upscale 2×</button>
                <button className={btn} onClick={() => upscaleLayer(l.id, 4)} title="Resample to 4× the pixels">Upscale 4×</button>
                <button className={btn} disabled={!l.base} onClick={() => restoreOriginal(l.id)} title="Go back to the original image">Restore original</button>
              </div>
              <div className="text-[11.5px] leading-snug text-[var(--muted)]">Vectorize traces flat colour areas. Upscale resamples to more pixels for print; it does not add new detail.</div>
            </>
          )}

          {isImage && cropOpen && (
            <div className="flex flex-col gap-2 rounded-xl border border-[var(--border)] p-2.5">
              <SliderRow label="Top" value={c.t * 100} min={0} max={90} step={0.5} onChange={(v) => setCrop('t', v / 100)} format={(v) => Math.round(v) + '%'} />
              <SliderRow label="Bottom" value={c.b * 100} min={0} max={90} step={0.5} onChange={(v) => setCrop('b', v / 100)} format={(v) => Math.round(v) + '%'} />
              <SliderRow label="Left" value={c.l * 100} min={0} max={90} step={0.5} onChange={(v) => setCrop('l', v / 100)} format={(v) => Math.round(v) + '%'} />
              <SliderRow label="Right" value={c.r * 100} min={0} max={90} step={0.5} onChange={(v) => setCrop('r', v / 100)} format={(v) => Math.round(v) + '%'} />
              <div className="flex gap-1.5">
                <button className={btn + ' flex-1'} onClick={() => trimEmpty(l.id)}>Trim empty</button>
                <button className={btn + ' flex-1'} onClick={() => resetCrop(l.id)}>Reset crop</button>
              </div>
            </div>
          )}

          {isImage && (
            <>
              <SliderRow label="Hue" value={l.hue || 0} min={-180} max={180} step={1} onChange={(v) => updateLayer(l.id, { hue: v }, 'hue:' + l.id)} format={(v) => Math.round(v) + '°'} />
              <SliderRow label="Saturation" value={l.sat ?? 100} min={0} max={200} step={1} onChange={(v) => updateLayer(l.id, { sat: v }, 'sat:' + l.id)} format={(v) => Math.round(v) + '%'} />
              <ToggleRow label="Fill with colour" on={!!l.tint} onChange={(v) => updateLayer(l.id, { tint: v ? '#ffffff' : null })} />
              {l.tint && <Swatches colors={TEXTCOLORS} value={l.tint} onChange={(col) => updateLayer(l.id, { tint: col }, 'tint:' + l.id)} />}
              <button className={btn} onClick={() => updateLayer(l.id, { tint: null, invert: false, hue: 0, sat: 100 }, 'colors:' + l.id)}>Reset colours</button>
            </>
          )}

          <div className="grid grid-cols-2 gap-1.5">
            {isImage ? (
              <button className={btn + (l.halftone ? ' on' : '')} onClick={() => updateLayer(l.id, { halftone: !l.halftone }, 'ht:' + l.id)} title="Dot screen print effect">Halftone</button>
            ) : <span />}
            <button className={btn + (l.wrap ? ' on' : '')} onClick={() => updateLayer(l.id, { wrap: !l.wrap }, 'wrap:' + l.id)} title="Let the artwork run across seams onto neighbouring pieces">Wrap over seams</button>
          </div>

          <div className="text-[12.5px] text-[var(--muted)]">Place at</div>
          <div className="grid grid-cols-2 gap-1.5">
            {PLACE_PRESETS.map((p) => (
              <button key={p.id} className={btn} onClick={() => placeLayer(l.id, p.id)}>{p.label}</button>
            ))}
          </div>
          <button className="mt-1 text-[12px] text-[var(--muted)] underline" onClick={() => setUI({ selectedId: null })}>Deselect</button>
        </div>
      )}
    </div>
  );
}
