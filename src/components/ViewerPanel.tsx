import { useEffect, useRef, useState } from 'react';
import { Icon, Segmented } from './ui';
import SelectedItemPanel from './SelectedItemPanel';
import { getState, setSettings, setUI, useDoc, useUI } from '../lib/store';
import { Scene3D } from '../lib/scene3d';
import { getGarment, getPattern, layoutFor } from '../lib/garments';
import { atlasScale, onImageLoaded, renderAtlas } from '../lib/draw';
import { drawBackdrop } from '../lib/backdrop';
import { sceneRef } from '../lib/actions';
import { exportGarmentGLB } from '../lib/thumbs';
import { useT } from '../lib/i18n';

export default function ViewerPanel() {
  const doc = useDoc();
  const ui = useUI();
  const t = useT();
  const wrap = useRef<HTMLDivElement>(null);
  const gl = useRef<HTMLCanvasElement>(null);
  const bd = useRef<HTMLCanvasElement>(null);
  const scene = useRef<Scene3D | null>(null);
  const [failed, setFailed] = useState(false);
  const [dim, setDim] = useState({ w: 0, h: 0 });
  const [busy, setBusy] = useState(false);
  const atlasOut = useRef<HTMLCanvasElement | null>(null);
  const atlasIn = useRef<HTMLCanvasElement | null>(null);
  const prev = useRef<{ g: string; layers: unknown; key: string; q: string; ready: boolean }>({ g: '', layers: null, key: '', q: '', ready: false });
  const g = getGarment(doc.garmentId);

  // ------------------------------------------------------------------ create scene
  useEffect(() => {
    if (!gl.current || !wrap.current) return;
    let s: Scene3D;
    try { s = new Scene3D(gl.current); } catch (e) { console.error(e); setFailed(true); return; }
    scene.current = s;
    // dev-only hook used to export catalogue garments as GLB files (not present in production builds)
    if (import.meta.env.DEV) (window as unknown as { __bbExport?: unknown }).__bbExport = exportGarmentGLB;
    sceneRef.current = s;
    const el = wrap.current;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth, h = el.clientHeight;
      setDim({ w, h });
      s.resize(w, h);
      if (s.pat) {
        s.frame(s.pat);
        const cam = getState().ui.cam;
        if (cam) s.goTo(s.presetSpherical(cam), undefined, 1);
      }
    });
    ro.observe(el);
    s.controls.addEventListener('start', () => { if (getState().ui.cam) setUI({ cam: null }); });
    prev.current = { g: '', layers: null, key: '', q: '', ready: false };
    setDim({ w: el.clientWidth, h: el.clientHeight });
    s.resize(el.clientWidth, el.clientHeight);
    return () => { ro.disconnect(); s.dispose(); scene.current = null; if (sceneRef.current === s) sceneRef.current = null; };
  }, []);

  // ------------------------------------------------------------------ sync document -> scene
  const sync = (force = false) => {
    const s = scene.current;
    if (!s) return;
    const d = getState().doc;
    const q = getState().ui.quality;
    const p = prev.current;
    const st = d.settings;
    const designKey = [st.fabricColor, st.colorMode, st.color2, st.gradAngle, st.wash, st.labelColor, st.brightness, st.contrast].join('|');
    let garmentChanged = false;
    const shape = st.mesh3d === 'realistic' ? 'realistic' : 'pattern';
    const gk = d.garmentId + '|' + shape;
    if (p.g !== gk) {
      s.setGarment(d.garmentId, shape);
      if (!p.ready) { s.frame(getPattern(d.garmentId)); s.initCamera(); }
      else s.goTo(s.presetSpherical('front'));
      p.g = gk; garmentChanged = true;
    }
    if (garmentChanged || force || p.layers !== d.layers || p.key !== designKey || p.q !== q) {
      const pat = getPattern(d.garmentId);
      const lo = layoutFor(pat, 'outside'), li = layoutFor(pat, 'inside');
      const max = q === 'low' ? 1024 : q === 'high' ? 3072 : 2048;
      atlasOut.current = renderAtlas(lo, st, d.layers, atlasScale(lo, max), atlasOut.current || undefined);
      atlasIn.current = renderAtlas(li, st, d.layers, atlasScale(li, max), atlasIn.current || undefined);
      s.setAtlas(atlasOut.current, atlasIn.current, st);
      p.layers = d.layers; p.key = designKey; p.q = q;
    }
    s.applySettings(st, getState().ui.flat, q);
    p.ready = true;
  };
  const raf = useRef(0);
  useEffect(() => {
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => sync());
  });
  useEffect(() => {
    const off = onImageLoaded(() => sync(true));
    return () => { off(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ------------------------------------------------------------------ backdrop
  const s = doc.settings;
  useEffect(() => {
    const c = bd.current;
    if (!c || dim.w < 4) return;
    c.width = dim.w; c.height = dim.h;
    drawBackdrop(c.getContext('2d')!, dim.w, dim.h, getState().doc.settings);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dim.w, dim.h, s.backdropOn, s.backdropColor, s.backdropLight, s.invertLight, s.backdropBrightness, s.backdropContrast]);

  // live indicator
  useEffect(() => {
    if (!ui.busyAt) return;
    setBusy(true);
    const id = window.setTimeout(() => setBusy(false), 650);
    return () => window.clearTimeout(id);
  }, [ui.busyAt]);

  const preset = (p: 'front' | 'back' | 'side') => { scene.current?.setPreset(p); setUI({ cam: p }); };

  return (
    <section className="relative flex min-w-0 flex-1 flex-col border-l border-[var(--border)] bg-[var(--panel)]">
      <div className="flex h-[52px] shrink-0 items-center justify-between gap-2 px-4">
        <div className="panel-title whitespace-nowrap">{t('3D Preview')}</div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <button className={'ibtn ' + (ui.menu === 'quality' ? 'on' : '')} title="Render quality" onClick={() => setUI({ menu: ui.menu === 'quality' ? null : 'quality' })}><Icon n="gauge" s={18} /></button>
            {ui.menu === 'quality' && (
              <div className="tool-card absolute right-0 top-10 z-30 w-[190px]">
                <div className="px-2 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">Render quality</div>
                {(['low', 'balanced', 'high'] as const).map((q) => (
                  <button key={q} className={'flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[13.5px] capitalize hover:bg-[var(--panel2)] ' + (ui.quality === q ? 'text-[var(--accent-text)]' : '')}
                    onClick={() => { setUI({ quality: q, menu: null }); }}>
                    {q}{ui.quality === q && <Icon n="check" s={14} />}
                  </button>
                ))}
              </div>
            )}
          </div>
          <Segmented className="soft" value={(ui.cam || '') as 'front'} onChange={preset}
            options={[{ id: 'front', label: t('Front') }, { id: 'back', label: t('Back') }, { id: 'side', label: t('Side') }]} />
        </div>
      </div>
      <div ref={wrap} className="relative min-h-0 flex-1 overflow-hidden">
        <canvas ref={bd} className="absolute inset-0 h-full w-full" />
        <canvas ref={gl} className="absolute inset-0 h-full w-full touch-none" style={{ width: dim.w, height: dim.h }} onContextMenu={(e) => e.preventDefault()} />
        {failed && (
          <div className="absolute inset-0 flex items-center justify-center p-8 text-center text-sm text-white/80">WebGL is not available in this browser, so the 3D preview cannot be shown.</div>
        )}
        {/* garment selector */}
        <button className="tool-card absolute right-3 top-3 z-10 flex min-w-[210px] items-center gap-3 !rounded-2xl !p-2 !pr-3 text-left transition hover:brightness-110" onClick={() => setUI({ modal: 'garments' })} title="Choose a garment">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)]"><Icon n="shirt" s={21} /></span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-[14px] font-extrabold tracking-wide text-[var(--accent-text)]">{g.name}</span>
            <span className="truncate text-[13px] text-[var(--text)]">{g.sub}</span>
          </span>
          <Icon n="chevDown" s={16} className="text-[var(--muted)]" />
        </button>
        {/* live preview */}
        <SelectedItemPanel />
        <div className="absolute left-3 top-3 z-10 flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--panel)]/90 px-3 py-1.5 text-[12.5px] backdrop-blur">
          <span className={'live-dot ' + (busy ? 'busy' : '')} />
          <span className="text-[var(--muted)]">{busy ? 'Updating…' : t('Live preview')}</span>
        </div>
        {/* bottom toolbar */}
        <div className="float-bar absolute bottom-3.5 left-1/2 -translate-x-1/2 gap-1 whitespace-nowrap">
          <button className="flex h-9 items-center gap-2 rounded-lg border-0 bg-transparent px-3 text-[14px] font-semibold hover:bg-[var(--panel2)]" onClick={() => { scene.current?.resetView(); setUI({ cam: 'front', resetTick: ui.resetTick + 1 }); }}>
            <Icon n="refresh" s={17} className="text-[var(--muted)]" /><span className="max-[1250px]:hidden">{t('Reset view')}</span>
          </button>
          <button className={'flex h-9 items-center gap-1.5 rounded-lg border-0 px-2.5 text-[13px] font-semibold hover:bg-[var(--panel2)] ' + (s.neckLabel ? 'text-[var(--accent-text)]' : 'text-[var(--muted)]')} title="Show / hide neck label" onClick={() => setSettings({ neckLabel: !s.neckLabel }, 'neckLabel')}><Icon n="type" s={16} /><span className="max-[1250px]:hidden">{t('Neck label')}</span></button>
          <button className={'ibtn !h-9 !w-9 ' + (ui.flat ? 'on' : '')} title="Flat-lay view" onClick={() => setUI({ flat: !ui.flat })}><Icon n="flat" s={17} /></button>
          <button className={'ibtn !h-9 !w-9 ' + (s.hanger && !ui.flat ? 'on' : '')} title="Show / hide hanger" onClick={() => { if (ui.flat) setUI({ flat: false }); setSettings({ hanger: ui.flat ? true : !s.hanger }, 'hanger'); }}><Icon n="hanger" s={18} /></button>
        </div>
      </div>
    </section>
  );
}
