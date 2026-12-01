import { useEffect } from 'react';
import Header from './components/Header';
import PatternPanel from './components/PatternPanel';
import ViewerPanel from './components/ViewerPanel';
import Inspector from './components/Inspector';
import Modals from './components/Modals';
import { Icon } from './components/ui';
import CookieBanner from './components/CookieBanner';
import { getState, redo, setUI, toast, undo, updateLayer, useUI } from './lib/store';
import { addImage, addImageFromFile, addText, deleteLayer, duplicateLayer, saveProject } from './lib/actions';

export default function App() {
  const ui = useUI();

  useEffect(() => { document.documentElement.dataset.theme = ui.theme; }, [ui.theme]);

  // refit the pattern when the panel becomes visible again
  useEffect(() => { setUI({ fitTick: getState().ui.fitTick + 1 }); }, [ui.view, ui.leftCollapsed]);

  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      const typing = !!el.closest('input,textarea,select,[contenteditable]');
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (mod && k === 's') { e.preventDefault(); saveProject(); return; }
      if (typing) return;
      if (mod && k === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
      if (mod && k === 'y') { e.preventDefault(); redo(); return; }
      const st = getState();
      const sel = st.doc.layers.find((l) => l.id === st.ui.selectedId);
      if (mod && k === 'd') { e.preventDefault(); if (sel) duplicateLayer(sel.id); return; }
      if (mod) return;
      if (k === 'v') setUI({ tool: 'select' });
      else if (k === 'h') setUI({ tool: 'hand' });
      else if (k === 'i') addImage();
      else if (k === 't') { e.preventDefault(); addText(); }
      else if (k === 's') setUI({ menu: st.ui.menu === 'shapes' ? null : 'shapes' });
      else if (k === '?' || (k === '/' && e.shiftKey)) setUI({ modal: 'help' });
      else if (k === '+' || k === '=') setUI({ zoom: Math.min(8, st.ui.zoom * 1.2) });
      else if (k === '-' || k === '_') setUI({ zoom: Math.max(0.1, st.ui.zoom / 1.2) });
      else if (k === '0') setUI({ fitTick: st.ui.fitTick + 1 });
      else if (k === 'escape') setUI({ selectedId: null, menu: null, modal: null });
      else if ((k === 'delete' || k === 'backspace') && sel) { e.preventDefault(); deleteLayer(sel.id); }
      else if (k.startsWith('arrow') && sel) {
        e.preventDefault();
        const d = e.shiftKey ? 1 : 0.1;
        updateLayer(sel.id, { x: sel.x + (k === 'arrowright' ? d : k === 'arrowleft' ? -d : 0), y: sel.y + (k === 'arrowdown' ? d : k === 'arrowup' ? -d : 0) }, 'nudge:' + sel.id);
      }
    };
    const paste = (e: ClipboardEvent) => {
      if ((e.target as HTMLElement).closest('input,textarea')) return;
      const item = Array.from(e.clipboardData?.items || []).find((i) => i.type.startsWith('image/'));
      const f = item?.getAsFile();
      if (f) { e.preventDefault(); addImageFromFile(f, 'Pasted image'); }
    };
    const md = (e: MouseEvent) => {
      const m = getState().ui.menu;
      if ((m === 'quality' || m === 'shapes') && !(e.target as HTMLElement).closest('.tool-card,.ibtn,.tool')) setUI({ menu: null });
    };
    window.addEventListener('keydown', kd);
    window.addEventListener('paste', paste);
    document.addEventListener('mousedown', md);
    return () => { window.removeEventListener('keydown', kd); window.removeEventListener('paste', paste); document.removeEventListener('mousedown', md); };
  }, []);

  useEffect(() => { void toast; }, []);

  const showPattern = ui.view !== '3d' && !(ui.view === 'split' && ui.leftCollapsed);
  const showViewer = ui.view !== 'pattern';

  return (
    <div className="flex h-full flex-col bg-[var(--bg)] text-[var(--text)]">
      <Header />
      <main className="flex min-h-0 flex-1">
        <div className={'flex min-w-0 flex-1 ' + (showPattern ? '' : 'hidden')}><PatternPanel /></div>
        <div className={'flex min-w-0 flex-1 ' + (showViewer ? '' : 'hidden')}><ViewerPanel /></div>
        <Inspector />
      </main>
      <Modals />
      <CookieBanner />
      {ui.progress && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/50 backdrop-blur-[2px]">
          <div className="modal flex items-center gap-3 px-6 py-4 text-[14px] font-medium">
            <Icon n="refresh" s={20} className="spin text-[var(--accent-text)]" />{ui.progress}
          </div>
        </div>
      )}
      {ui.toast && (
        <div key={ui.toast.id} className={'toast fixed bottom-6 left-1/2 z-[99] flex items-center gap-2 rounded-xl border px-4 py-2.5 text-[13.5px] shadow-2xl ' + (ui.toast.kind === 'err' ? 'border-red-500/40 bg-[#3a1c1c] text-red-200' : 'border-[var(--border)] bg-[var(--panel2)]')}>
          <Icon n={ui.toast.kind === 'err' ? 'info' : 'check'} s={16} className={ui.toast.kind === 'err' ? '' : 'text-[var(--accent-text)]'} />{ui.toast.msg}
        </div>
      )}
    </div>
  );
}
