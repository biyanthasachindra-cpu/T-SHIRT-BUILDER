import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Icon, Row, Segmented, Select, SectionTitle, SliderRow, Swatches, Toggle, ToggleRow } from './ui';
import { alignLayer, rotateLayerBy } from '../lib/actions';
import {
  applyDefaults, getState, hasSavedDefaults, saveDefaults, setDoc, setSettings, setUI, updateLayer, useDoc, useUI,
} from '../lib/store';
import {
  addImage, addShape, addText, deleteLayer, duplicateLayer, moveLayerBy, reorderLayer,
} from '../lib/actions';
import { useT } from '../lib/i18n';
import { ImageControls, PlaceControls, ShapeControls, TextControls } from './ArtworkControls';
import { getGarment, getPattern, layoutFor, pieceAt } from '../lib/garments';
import { fromUnit, textBox, toUnit } from '../lib/draw';
import {
  BACKDROP_LIGHTS, DESIGN_KEYS, LABEL_SHAPES, Layer, MATERIALS, SCENE_KEYS, Settings, WASHES,
} from '../lib/types';

const FABRIC = ['#efece6', '#ffffff', '#111111', '#2b3a63', '#5b6b44', '#9b1f27', '#c9ab7c', '#a9bfd6', '#e8a4b0', '#8c8c8c'];
const BACKDROPS = [
  '#eeece8', '#ffffff', '#e9e3d5', '#d9d0c0', '#dde6da', '#d3dfec', '#e8d8d6',
  '#a3a3a0', '#2a2b2a', '#d95f1f', '#4a3a6b', '#1a1b1c', '#ece4d3', '#9b1c26',
  '#1f4b33', '#f7f7f7', '#c9a24b',
];
const HANGERS = ['#f4f4f1', '#232323', '#b98f68', '#7a5337', '#a1a7b0', '#d8b04a'];
const LABELS = ['#f4f1ea', '#efe3c8', '#161616'];

function Num({ label, value, onChange, step = 0.1, suffix }: { label: string; value: number; onChange: (v: number) => void; step?: number; suffix?: string }) {
  const [txt, setTxt] = useState(String(value));
  const focus = useRef(false);
  useEffect(() => { if (!focus.current) setTxt(String(value)); }, [value]);
  return (
    <label className="flex flex-1 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--panel2)] px-2 focus-within:border-[var(--accent)]">
      <span className="w-3 text-[11px] font-semibold text-[var(--muted)]">{label}</span>
      <input
        className="h-8 w-full min-w-0 bg-transparent text-[13px] outline-none" type="number" step={step} value={txt}
        onFocus={() => { focus.current = true; }}
        onBlur={() => { focus.current = false; setTxt(String(value)); }}
        onChange={(e) => { setTxt(e.target.value); const v = parseFloat(e.target.value); if (!Number.isNaN(v)) onChange(v); }}
      />
      {suffix && <span className="text-[11px] text-[var(--muted)]">{suffix}</span>}
    </label>
  );
}

function Thumb({ l }: { l: Layer }) {
  if (l.kind === 'image' && l.src) return <div className="thumb"><img src={l.src} alt="" style={{ background: '#fff' }} /></div>;
  if (l.kind === 'text') return <div className="thumb !bg-[#2e3331]"><span style={{ color: l.color, fontFamily: l.font, fontWeight: l.bold ? 700 : 400, fontSize: 20 }}>Aa</span></div>;
  return <div className="thumb !bg-[#2e3331] text-white"><Icon n={l.shape === 'rect' ? 'rect' : l.shape || 'rect'} s={22} /></div>;
}

function LayerProps({ l }: { l: Layer }) {
  const ui = useUI();
  const taRef = useRef<HTMLTextAreaElement>(null);
  const t = useT();
  const unit = ui.unit;
  useEffect(() => {
    const f = () => { taRef.current?.focus(); taRef.current?.select(); };
    window.addEventListener('bb-focus-text', f);
    return () => window.removeEventListener('bb-focus-text', f);
  }, []);
  const lock = l.kind !== 'shape';
  const setText = (p: Partial<Layer>) => {
    const next = { ...l, ...p };
    const b = textBox(next);
    updateLayer(l.id, { ...p, w: b.w, h: b.h }, 'txt:' + l.id + Object.keys(p).join());
  };
  const setW = (v: number) => {
    const w = Math.max(0.3, fromUnit(v, unit));
    if (l.kind === 'text') { const k = w / l.w; setText({ size: Math.max(0.5, (l.size || 6) * k) }); return; }
    updateLayer(l.id, lock ? { w, h: (l.h * w) / l.w } : { w }, 'w:' + l.id);
  };
  const setH = (v: number) => {
    const h = Math.max(0.3, fromUnit(v, unit));
    if (l.kind === 'text') { const k = h / l.h; setText({ size: Math.max(0.5, (l.size || 6) * k) }); return; }
    updateLayer(l.id, lock ? { h, w: (l.w * h) / l.h } : { h }, 'h:' + l.id);
  };
  const switchSide = () => {
    const d = getState().doc;
    const pat = getPattern(d.garmentId);
    const from = layoutFor(pat, l.side);
    const to = layoutFor(pat, l.side === 'outside' ? 'inside' : 'outside');
    const pc = pieceAt(from, l.x, l.y);
    const target = to.pieces.find((p) => p.role === pc?.role) || to.pieces.find((p) => p.role === (pc?.role === 'ribB' ? 'back' : 'front')) || to.pieces[0];
    const rx = pc ? (l.x - pc.ox) / pc.w : 0.5, ry = pc ? (l.y - pc.oy) / pc.h : 0.3;
    updateLayer(l.id, { side: l.side === 'outside' ? 'inside' : 'outside', x: target.ox + rx * target.w, y: target.oy + ry * target.h }, 'side');
    setUI({ selectedId: l.id });
    setDoc((x) => ({ ...x, side: l.side === 'outside' ? 'inside' : 'outside' }));
  };
  return (
    <div className="insp-sec">
      <SectionTitle right={<span className="text-[11px] uppercase tracking-wide text-[var(--muted)]">{l.kind}</span>}>{t('Properties')}</SectionTitle>
      <input className="inp mb-2.5" value={l.name} onChange={(e) => updateLayer(l.id, { name: e.target.value }, 'name:' + l.id)} aria-label="Layer name" />
      {l.kind === 'text' && (
        <div className="mb-2.5 flex flex-col gap-2.5">
          <textarea ref={taRef} className="inp" rows={2} value={l.text} onChange={(e) => setText({ text: e.target.value, name: e.target.value.split('\n')[0].slice(0, 40) || 'Text' })} />
          <div className="flex items-center gap-2">
            <button className={'ibtn !border !border-[var(--border)] ' + (l.bold ? 'on' : '')} onClick={() => setText({ bold: !l.bold })} title="Bold"><Icon n="bold" s={16} /></button>
            <button className={'ibtn !border !border-[var(--border)] ' + (l.italic ? 'on' : '')} onClick={() => setText({ italic: !l.italic })} title="Italic"><Icon n="italic" s={16} /></button>
            <div className="flex gap-1">
              {(['left', 'center', 'right'] as const).map((a) => (
                <button key={a} className={'ibtn !border !border-[var(--border)] ' + (l.align === a ? 'on' : '')} onClick={() => setText({ align: a })}><Icon n={a === 'left' ? 'alignLeft' : a === 'center' ? 'alignCenter' : 'alignRight'} s={16} /></button>
              ))}
            </div>
          </div>
          <TextControls l={l} setText={setText} />
        </div>
      )}
      {l.kind === 'shape' && <ShapeControls l={l} set={(p, key) => updateLayer(l.id, p, key)} />}
      {l.kind === 'image' && <ImageControls l={l} />}
      <PlaceControls l={l} />
      <div className="mb-2 flex gap-2">
        <Num label="X" value={+toUnit(l.x, unit).toFixed(2)} onChange={(v) => updateLayer(l.id, { x: fromUnit(v, unit) }, 'x:' + l.id)} suffix={unit} />
        <Num label="Y" value={+toUnit(l.y, unit).toFixed(2)} onChange={(v) => updateLayer(l.id, { y: fromUnit(v, unit) }, 'y:' + l.id)} suffix={unit} />
      </div>
      <div className="mb-2 flex gap-2">
        <Num label="W" value={+toUnit(l.w, unit).toFixed(2)} onChange={setW} suffix={unit} />
        <Num label="H" value={+toUnit(l.h, unit).toFixed(2)} onChange={setH} suffix={unit} />
      </div>
      <SliderRow label="Rotation" value={l.rot} min={-180} max={180} step={1} onChange={(v) => updateLayer(l.id, { rot: v }, 'rot:' + l.id)} format={(v) => Math.round(v) + '°'} />
      <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
        <button className="chip" onClick={() => rotateLayerBy(l.id, -90)} title="Rotate 90° left"><Icon n="reset" s={14} />-90°</button>
        <button className="chip" onClick={() => rotateLayerBy(l.id, 90)} title="Rotate 90° right"><Icon n="reset" s={14} />+90°</button>
      </div>
      <div className="mb-2.5 flex flex-wrap gap-1.5" aria-label="Align to garment piece">
        {([['left', 'L', 'Align left'], ['hcenter', 'C', 'Centre horizontally'], ['right', 'R', 'Align right'], ['top', 'T', 'Align top'], ['vcenter', 'M', 'Centre vertically'], ['bottom', 'B', 'Align bottom']] as const).map(([k, short, title]) => (
          <button key={k} className="chip min-w-[34px] justify-center" title={title} onClick={() => alignLayer(l.id, k)}>{short}</button>
        ))}
      </div>
      <SliderRow label="Opacity" value={l.opacity} min={0} max={1} step={0.01} onChange={(v) => updateLayer(l.id, { opacity: v }, 'op:' + l.id)} format={(v) => Math.round(v * 100) + '%'} />
      <div className="mt-2 flex flex-wrap gap-2">
        <button className="chip" onClick={() => updateLayer(l.id, { flipX: !l.flipX })}><Icon n="flip" s={14} />Mirror</button>
        <button className="chip" onClick={switchSide}><Icon n="layers" s={14} />{l.side === 'outside' ? 'Move inside' : 'Move outside'}</button>
        <button className="chip" onClick={() => moveLayerBy(l.id, -1)}><Icon n="up" s={14} />Up</button>
        <button className="chip" onClick={() => moveLayerBy(l.id, 1)}><Icon n="down" s={14} />Down</button>
        <button className="chip" onClick={() => duplicateLayer(l.id)}><Icon n="copy" s={14} />Duplicate</button>
        <button className="chip !text-red-400" onClick={() => deleteLayer(l.id)}><Icon n="trash" s={14} />Delete</button>
      </div>
    </div>
  );
}

function DefaultsBox({ group }: { group: 'design' | 'scene' }) {
  const t = useT();
  const doc = useDoc();
  const [tick, setTick] = useState(0);
  const keys = group === 'design' ? DESIGN_KEYS : SCENE_KEYS;
  const saved = useMemo(() => { try { return JSON.parse(localStorage.getItem('bb_defaults_v3') || '{}'); } catch { return {}; } }, [tick, doc.settings]);
  void hasSavedDefaults;
  const changedFromSaved = keys.some((k: keyof Settings) => saved[k] === undefined || saved[k] !== doc.settings[k]);
  return (
    <div className="m-4 rounded-2xl border border-[var(--border)] bg-[var(--panel)] p-3.5">
      <div className="mb-3 text-[13.5px] font-bold">{t('Default settings')}</div>
      <button className="btn mb-2.5 !h-11 w-full" onClick={() => { applyDefaults(group); setTick((x) => x + 1); }}><Icon n="reset" s={16} />{t('Reset to saved defaults')}</button>
      <div className="grid grid-cols-2 gap-2.5">
        <button
          className={'flex h-[84px] flex-col items-center justify-center gap-2 rounded-xl border text-[13px] font-medium transition ' + (changedFromSaved ? 'border-[var(--accent)] bg-[var(--accent)] text-white' : 'border-[var(--accent)]/30 bg-[var(--accent-soft)] text-[var(--accent-text)]')}
          onClick={() => { saveDefaults(group); setTick((x) => x + 1); }}
        ><Icon n="bookmark" s={19} />{t('Save as default')}</button>
        <button className="flex h-[84px] flex-col items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--panel2)] px-2 text-center text-[13px] font-medium leading-tight hover:bg-[var(--panel3)]" onClick={() => { applyDefaults(group, true); setTick((x) => x + 1); }}>
          <Icon n="sliders" s={19} />{t('Restore factory settings')}
        </button>
      </div>
    </div>
  );
}

function Collapse({ title, children, open, onToggle }: { title: string; children: ReactNode; open: boolean; onToggle: () => void }) {
  return (
    <div className="insp-sec !py-0">
      <button className="flex h-[54px] w-full items-center justify-between border-0 bg-transparent text-[15px] font-bold" onClick={onToggle}>
        {title}<Icon n="chevRight" s={17} className={'text-[var(--muted)] transition-transform ' + (open ? 'rotate-90' : '')} />
      </button>
      {open && <div className="pb-4">{children}</div>}
    </div>
  );
}

function DesignTab() {
  const doc = useDoc();
  const ui = useUI();
  const t = useT();
  const s = doc.settings;
  const g = getGarment(doc.garmentId);
  const [menu, setMenu] = useState(false);
  const [dragI, setDragI] = useState<number | null>(null);
  const [overI, setOverI] = useState<number | null>(null);
  const sel = doc.layers.find((l) => l.id === ui.selectedId);
  const set = (p: Partial<Settings>) => setSettings(p);
  const fmt2 = (v: number) => v.toFixed(2);
  useEffect(() => {
    if (!menu) return;
    const h = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest('[data-lm]')) setMenu(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [menu]);

  return (
    <div>
      <div className="insp-sec">
        <SectionTitle>{t('Artwork')}</SectionTitle>
        <div className="grid grid-cols-2 gap-2.5">
          <button className="btn !h-11" onClick={addImage}><Icon n="image" s={18} />{t('Image')}</button>
          <button className="btn !h-11" onClick={() => addText()}><Icon n="type" s={18} />{t('Text')}</button>
        </div>
        <div className="mt-2 text-[11.5px] leading-snug text-[var(--muted)]">Tip: drop image files straight onto the pattern, or paste from the clipboard.</div>
      </div>

      <div className="insp-sec">
        <SectionTitle right={
          <div className="relative" data-lm>
            <button className="ibtn" onClick={() => setMenu((m) => !m)} title="Add layer"><Icon n="plus" s={19} /></button>
            {menu && (
              <div className="tool-card absolute right-0 top-9 z-20 w-[150px]">
                {[['image', 'Image', addImage], ['type', 'Text', () => addText()], ['square', 'Rectangle', () => addShape('rect')], ['circle', 'Circle', () => addShape('circle')], ['star', 'Star', () => addShape('star')]].map(([ic, lb, fn]) => (
                  <button key={lb as string} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13.5px] hover:bg-[var(--panel2)]" onClick={() => { setMenu(false); (fn as () => void)(); }}>
                    <Icon n={ic as string} s={16} className="text-[var(--muted)]" />{lb as string}
                  </button>
                ))}
              </div>
            )}
          </div>
        }>{t('Layers')}</SectionTitle>
        {doc.layers.length === 0 && <div className="rounded-xl border border-dashed border-[var(--border)] p-4 text-center text-[13px] text-[var(--muted)]">No artwork yet. Add an image, text or shape.</div>}
        <div className="flex flex-col gap-1">
          {doc.layers.map((l, i) => (
            <div
              key={l.id}
              className={'layer group ' + (ui.selectedId === l.id ? 'on ' : '') + (overI === i && dragI !== i ? 'over' : '')}
              draggable
              onDragStart={(e) => { setDragI(i); e.dataTransfer.effectAllowed = 'move'; }}
              onDragOver={(e) => { e.preventDefault(); setOverI(i); }}
              onDragEnd={() => { setDragI(null); setOverI(null); }}
              onDrop={(e) => { e.preventDefault(); e.stopPropagation(); if (dragI !== null && dragI !== i) reorderLayer(dragI, i); setDragI(null); setOverI(null); }}
              onClick={() => { setUI({ selectedId: l.id }); if (l.side !== doc.side) setDoc((d) => ({ ...d, side: l.side })); if (l.side !== doc.side) setUI({ fitTick: ui.fitTick + 1 }); }}
            >
              <button className="ibtn !h-7 !w-7 shrink-0" title={l.visible ? 'Hide' : 'Show'} onClick={(e) => { e.stopPropagation(); updateLayer(l.id, { visible: !l.visible }); }}>
                <Icon n={l.visible ? 'eye' : 'eyeOff'} s={17} className={l.visible ? 'text-[var(--accent-text)]' : ''} />
              </button>
              <div style={{ opacity: l.visible ? 1 : 0.4 }}><Thumb l={l} /></div>
              <div className="min-w-0 flex-1" style={{ opacity: l.visible ? 1 : 0.5 }}>
                <div className="truncate text-[14px] font-semibold">{l.name}</div>
                <div className="truncate text-[12.5px] text-[var(--muted)]">{l.kind}{l.side === 'inside' ? ' · inside' : ''}</div>
              </div>
              <button className="ibtn !h-7 !w-7 shrink-0 opacity-0 group-hover:opacity-100" title="Delete layer" onClick={(e) => { e.stopPropagation(); deleteLayer(l.id); }}><Icon n="trash" s={15} /></button>
            </div>
          ))}
        </div>
      </div>

      {sel && <LayerProps key={sel.id} l={sel} />}

      <div className="insp-sec">
        <SectionTitle>{t('Fabric')}</SectionTitle>
        <div className="mb-3 -mt-1">
          <div className="text-[13px] font-medium">{g.name}</div>
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--accent-text)]">{g.sub}</div>
        </div>
        <Swatches colors={FABRIC} value={s.fabricColor} onChange={(c) => set({ fabricColor: c })} />
        <Row label={t('Colour')} className="mt-3">
          <div className="seg soft">
            {(['solid', 'gradient'] as const).map((m) => <button key={m} className={s.colorMode === m ? 'on' : ''} onClick={() => set({ colorMode: m })}>{t(m === 'solid' ? 'Solid' : 'Gradient')}</button>)}
          </div>
        </Row>
        {s.colorMode === 'gradient' && (
          <div className="mt-2 flex flex-col gap-1.5 rounded-xl bg-[var(--panel2)] p-3">
            <div className="text-[12.5px] text-[var(--muted)]">Second colour</div>
            <Swatches colors={FABRIC.slice(0, 7)} value={s.color2} onChange={(c) => set({ color2: c })} />
            <SliderRow label="Angle" value={s.gradAngle} min={0} max={360} step={5} onChange={(v) => set({ gradAngle: v })} format={(v) => Math.round(v) + '°'} />
          </div>
        )}
        <Row label={t('Wash')} className="mt-1.5">
          <Select value={s.wash} options={WASHES} onChange={(v) => set({ wash: v })} width={150} render={(v) => (v === 'None' ? t('None') : v)} />
        </Row>
      </div>

      <div className="insp-sec">
        <SectionTitle>{t('Appearance')}</SectionTitle>
        <Row label={t('Material')}><Select value={s.material} options={Object.keys(MATERIALS)} onChange={(v) => set({ material: v })} width={150} /></Row>
        <ToggleRow label={t('Fold shadows (AO)')} on={s.ao} onChange={(v) => set({ ao: v })} />
        <ToggleRow label={t('Fabric wrinkles')} on={s.wrinklesOn} onChange={(v) => set({ wrinklesOn: v })} />
        <SliderRow label={t('Wrinkles')} value={s.wrinkles} min={0} max={1} step={0.05} onChange={(v) => set({ wrinkles: v })} format={(v) => v.toFixed(1)} />
        <SliderRow label={t('Texture')} value={s.texture} min={0} max={1} step={0.05} onChange={(v) => set({ texture: v })} format={(v) => v.toFixed(1)} />
        <SliderRow label={t('Knit size')} value={s.knit} min={1} max={6} step={0.5} onChange={(v) => set({ knit: v })} format={(v) => '×' + v} />
        <SliderRow label={t('Brightness')} value={s.brightness} min={0.5} max={1.5} step={0.01} onChange={(v) => set({ brightness: v })} format={fmt2} />
        <SliderRow label={t('Contrast')} value={s.contrast} min={0.5} max={1.5} step={0.01} onChange={(v) => set({ contrast: v })} format={fmt2} />
      </div>

      <Collapse title={t('Key light')} open={ui.keyOpen} onToggle={() => setUI({ keyOpen: !ui.keyOpen })}>
        <ToggleRow label="Key light on" on={s.keyOn} onChange={(v) => set({ keyOn: v })} />
        <SliderRow label="Intensity" value={s.keyIntensity} min={0} max={4} step={0.05} onChange={(v) => set({ keyIntensity: v })} format={fmt2} />
        <SliderRow label="Direction" value={s.keyAzimuth} min={-180} max={180} step={1} onChange={(v) => set({ keyAzimuth: v })} format={(v) => Math.round(v) + '°'} />
        <SliderRow label="Height" value={s.keyElevation} min={0} max={85} step={1} onChange={(v) => set({ keyElevation: v })} format={(v) => Math.round(v) + '°'} />
        <SliderRow label="Softness" value={s.keySoft} min={0} max={1} step={0.05} onChange={(v) => set({ keySoft: v })} format={fmt2} />
        <div className="mt-2"><Swatches colors={['#fff6ea', '#ffffff', '#ffd9b0', '#cfe3ff']} value={s.keyColor} onChange={(c) => set({ keyColor: c })} /></div>
      </Collapse>

      <DefaultsBox group="design" />
    </div>
  );
}

function SceneTab() {
  const doc = useDoc();
  const t = useT();
  const s = doc.settings;
  const set = (p: Partial<Settings>) => setSettings(p);
  return (
    <div>
      <div className="insp-sec">
        <SectionTitle>{t('3D model')}</SectionTitle>
        <Segmented
          options={[{ id: 'realistic', label: t('Realistic') }, { id: 'pattern', label: t('Pattern mesh') }]}
          value={s.mesh3d === 'realistic' ? 'realistic' : 'pattern'}
          onChange={(v) => set({ mesh3d: v })}
        />
        <div className="mt-2 text-[12px] leading-relaxed text-[var(--muted)]">
          Realistic uses licensed GLB models (MIT / CC0) for each garment type. Pattern mesh shows the shape built from the sewing pattern.
        </div>
      </div>

      <div className="insp-sec">
        <SectionTitle>{t('Backdrop')}</SectionTitle>
        <ToggleRow label={t('Studio HDRI')} on={s.hdri} onChange={(v) => set({ hdri: v })} />
        <SliderRow wrap label={t('HDRI intensity')} value={s.hdriIntensity} min={0} max={3} step={0.05} onChange={(v) => set({ hdriIntensity: v })} format={(v) => v.toFixed(2)} />
        <SliderRow wrap label={t('HDRI rotation')} value={s.hdriRotation} min={0} max={360} step={1} onChange={(v) => set({ hdriRotation: v })} format={(v) => Math.round(v) + '°'} />
        <ToggleRow label={t('Studio backdrop')} on={s.backdropOn} onChange={(v) => set({ backdropOn: v })} />
        <ToggleRow label={t('Shadow on the backdrop')} on={s.backdropShadow} onChange={(v) => set({ backdropShadow: v })} />
        <div className="my-2.5"><Swatches colors={BACKDROPS} value={s.backdropColor} onChange={(c) => set({ backdropColor: c, backdropOn: true })} /></div>
        <Row label={t('Backdrop light')}><Select value={s.backdropLight} options={BACKDROP_LIGHTS} onChange={(v) => set({ backdropLight: v })} width={150} render={(v) => (v === 'None' ? t('None') : v)} /></Row>
        <ToggleRow label={t('Invert light')} on={s.invertLight} onChange={(v) => set({ invertLight: v })} />
        <SliderRow wrap label={t('Backdrop brightness')} value={s.backdropBrightness} min={0.4} max={1.6} step={0.01} onChange={(v) => set({ backdropBrightness: v })} format={(v) => v.toFixed(2)} />
        <SliderRow wrap label={t('Backdrop contrast')} value={s.backdropContrast} min={0.5} max={1.5} step={0.01} onChange={(v) => set({ backdropContrast: v })} format={(v) => v.toFixed(2)} />
      </div>
      <div className="insp-sec">
        <SectionTitle>{t('Hanger')}</SectionTitle>
        <ToggleRow label={t('Show hanger')} on={s.hanger} onChange={(v) => set({ hanger: v })} />
        <div className="mt-2"><Swatches colors={HANGERS} value={s.hangerColor} onChange={(c) => set({ hangerColor: c })} /></div>
      </div>
      <div className="insp-sec">
        <SectionTitle>{t('Details')}</SectionTitle>
        <ToggleRow label={t('Neck label')} on={s.neckLabel} onChange={(v) => set({ neckLabel: v })} />
        <Row label={t('Label shape')} className="my-1"><Select value={s.labelShape} options={LABEL_SHAPES} onChange={(v) => set({ labelShape: v })} width={150} /></Row>
        <div className="my-2"><Swatches colors={LABELS} value={s.labelColor} onChange={(c) => set({ labelColor: c })} /></div>
        <ToggleRow label={t('Auto-rotate 3D')} on={s.autoRotate} onChange={(v) => set({ autoRotate: v })} />
        <ToggleRow label={t('Pattern markings')} on={s.markings} onChange={(v) => set({ markings: v })} />
      </div>
      <DefaultsBox group="scene" />
    </div>
  );
}

export default function Inspector() {
  const ui = useUI();
  const t = useT();
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => { scroller.current?.scrollTo({ top: 0 }); }, [ui.tab]);
  return (
    <aside className="flex w-[330px] shrink-0 flex-col border-l border-[var(--border)] bg-[var(--panel)] max-[900px]:w-[290px]">
      <div className="flex h-[52px] shrink-0 border-b border-[var(--border)]">
        {(['design', 'scene'] as const).map((k) => (
          <button key={k} className={'relative flex-1 border-0 bg-transparent text-[15px] font-semibold transition-colors ' + (ui.tab === k ? 'text-[var(--accent-text)]' : 'text-[var(--muted)] hover:text-[var(--text)]')} onClick={() => setUI({ tab: k })}>
            {t(k === 'design' ? 'Design' : 'Scene')}
            {ui.tab === k && <span className="absolute inset-x-0 bottom-[-1px] h-[2px] bg-[var(--accent)]" />}
          </button>
        ))}
      </div>
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto">
        {ui.tab === 'design' ? <DesignTab /> : <SceneTab />}
      </div>
    </aside>
  );
}

export { Toggle };
