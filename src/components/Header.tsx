import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Icon, Logo, Select } from './ui';
import { newProject, redo, setUI, undo, useStore, useUI } from '../lib/store';
import { LANGS, useT } from '../lib/i18n';
import {
  exportGLB, exportPieces, exportSVG, exportTechPack, exportTurntable, openProject, saveProject, snapshot3D,
} from '../lib/actions';
import type { ViewMode } from '../lib/types';

function ExportMenu({ anchor }: { anchor: HTMLElement | null }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => {
      const t = e.target as Node;
      if (ref.current?.contains(t) || anchor?.contains(t)) return;
      setUI({ menu: null });
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [anchor]);
  if (!anchor) return null;
  const r = anchor.getBoundingClientRect();
  const run = (fn: () => unknown) => () => { setUI({ menu: null }); fn(); };
  const items: ({ icon: string; label: string; sub: string; fn: () => unknown } | 'sep')[] = [
    { icon: 'camera', label: 'Catalog render', sub: 'High-res PNG / JPG / WebP, any angle', fn: () => setUI({ modal: 'catalog' }) },
    { icon: 'download', label: '3D snapshot', sub: 'Current camera angle as PNG', fn: snapshot3D },
    { icon: 'film', label: '360° video', sub: 'Turntable WebM, 6 seconds', fn: exportTurntable },
    { icon: 'box', label: '3D model (GLB)', sub: 'Textured mesh for Blender / AR', fn: exportGLB },
    'sep',
    { icon: 'image', label: 'Print files (ZIP)', sub: 'Artwork-only PNG per pattern piece', fn: () => exportPieces('print') },
    { icon: 'layers', label: 'Sublimation panels (ZIP)', sub: 'Full-colour panels with bleed', fn: () => exportPieces('sublimation') },
    { icon: 'square', label: 'Vector pattern (SVG)', sub: 'Cut outlines in real cm', fn: exportSVG },
    { icon: 'file', label: 'Tech pack (PDF)', sub: 'Specs, pieces, views, artwork', fn: exportTechPack },
    'sep',
    { icon: 'folder', label: 'Save project file', sub: 'Editable .json project', fn: saveProject },
  ];
  return createPortal(
    <div ref={ref} className="dd !fixed !p-1.5" style={{ top: r.bottom + 6, left: Math.max(8, r.right - 300), width: 300, maxHeight: 'calc(100vh - 80px)' }}>
      {items.map((it, i) =>
        it === 'sep' ? <div key={i} className="my-1 h-px bg-[var(--border)]" /> : (
          <button key={it.label} onClick={run(it.fn)} className="!items-start !justify-start !gap-3 !py-2">
            <Icon n={it.icon} s={18} className="mt-0.5 shrink-0 text-[var(--accent-text)]" />
            <span className="flex flex-col">
              <span className="text-[13.5px] font-medium">{it.label}</span>
              <span className="text-[11.5px] text-[var(--muted)]">{it.sub}</span>
            </span>
          </button>
        ))}
    </div>, document.body);
}

export default function Header() {
  const ui = useUI();
  const t = useT();
  const canUndo = useStore((s) => s.past.length > 0);
  const canRedo = useStore((s) => s.future.length > 0);
  const expRef = useRef<HTMLDivElement>(null);
  const views: { id: ViewMode; label: string }[] = [
    { id: 'pattern', label: t('Sewing pattern') }, { id: 'split', label: t('Split') }, { id: '3d', label: t('3D') },
  ];
  return (
    <header className="relative z-30 flex h-[52px] shrink-0 items-center gap-2 border-b border-[var(--border)] bg-[var(--panel)] px-2.5">
      <button className="ibtn" title="Collapse / expand the pattern panel" onClick={() => {
        if (ui.view === 'split') setUI({ leftCollapsed: !ui.leftCollapsed });
        else setUI({ view: 'split', leftCollapsed: false });
      }}>
        <Icon n="exit" s={19} className={ui.leftCollapsed ? 'rotate-180' : ''} />
      </button>
      <div className="hide-md"><Logo /></div>
      <div className="seg nav ml-1">
        {views.map((v) => (
          <button key={v.id} className={ui.view === v.id ? 'on' : ''} onClick={() => setUI({ view: v.id, leftCollapsed: false })}>{v.label}</button>
        ))}
      </div>
      <div className="hide-sm flex items-center rounded-full border border-[var(--border)] bg-[var(--panel2)] p-0.5">
        <button className={'flex h-7 w-8 items-center justify-center rounded-full ' + (ui.theme === 'light' ? 'bg-[var(--panel3)] text-[var(--text)]' : 'text-[var(--muted)]')} title="Light theme" onClick={() => setUI({ theme: 'light' })}><Icon n="sun" s={15} /></button>
        <button className={'flex h-7 w-8 items-center justify-center rounded-full ' + (ui.theme === 'dark' ? 'bg-[var(--panel3)] text-[var(--accent-text)]' : 'text-[var(--muted)]')} title="Dark theme" onClick={() => setUI({ theme: 'dark' })}><Icon n="moon" s={15} /></button>
      </div>
      <button className="ibtn hide-sm" title={t('Help') + ' (?)'} onClick={() => setUI({ modal: 'help' })}><Icon n="help" s={20} /></button>
      <div className="hide-md"><Select value={ui.lang} options={LANGS} onChange={(v) => setUI({ lang: v })} width={72} className="!h-8" /></div>
      <button className="ibtn" title={t('Undo') + ' (Ctrl+Z)'} disabled={!canUndo} onClick={undo}><Icon n="undo" s={19} /></button>
      <button className="ibtn" title={t('Redo') + ' (Ctrl+Shift+Z)'} disabled={!canRedo} onClick={redo}><Icon n="redo" s={19} /></button>
      <button className="ibtn hide-sm" title={t('New project')} onClick={() => { if (window.confirm('Start a new project? Your current artwork will be cleared (you can undo).')) newProject(); }}><Icon n="filePlus" s={19} /></button>
      <button className="ibtn hide-sm" title={t('Open project')} onClick={openProject}><Icon n="folder" s={19} /></button>
      <button className="ibtn hide-sm" title={t('Save project')} onClick={saveProject}><Icon n="download" s={19} /></button>
      <div className="flex-1" />
      <button className="btn hide-sm" onClick={snapshot3D}><Icon n="camera" s={16} className="hide-md" />{t('3D snapshot')}</button>
      <div ref={expRef} className="flex">
        <button className="btn primary !rounded-r-none" onClick={() => setUI({ menu: ui.menu === 'export' ? null : 'export' })}>{t('Export')}</button>
        <button className="btn primary !rounded-l-none !px-2.5 border-l !border-l-white/25" aria-label="Export options" onClick={() => setUI({ menu: ui.menu === 'export' ? null : 'export' })}><Icon n="chevDown" s={16} /></button>
      </div>
      {ui.menu === 'export' && <ExportMenu anchor={expRef.current} />}
      <button className="btn" onClick={() => setUI({ modal: 'login' })}>
        {ui.user ? (<><span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--accent)] text-[11px] font-bold text-white">{ui.user.name[0]?.toUpperCase()}</span><span className="hide-md max-w-[90px] truncate">{ui.user.name}</span></>) : t('Log in')}
      </button>
    </header>
  );
}
