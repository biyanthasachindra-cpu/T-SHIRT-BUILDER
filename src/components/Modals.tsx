import { useEffect, useRef, useState } from 'react';
import { Icon, Modal, Segmented, Toggle } from './ui';
import { changeGarment, setUI, toast, useDoc, useUI } from '../lib/store';
import { GARMENTS } from '../lib/garments';
import { cachedThumb, garmentThumb } from '../lib/thumbs';
import { catalogRender, CatalogOpts } from '../lib/actions';

function Thumb({ id }: { id: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [src, setSrc] = useState<string | null>(cachedThumb(id));
  useEffect(() => {
    if (src) return;
    const el = ref.current;
    let alive = true;
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      garmentThumb(id).then((u) => alive && setSrc(u)).catch(() => {});
    }, { rootMargin: '120px' });
    if (el) io.observe(el);
    return () => { alive = false; io.disconnect(); };
  }, [id, src]);
  return (
    <div ref={ref} className="h-full w-full">
      {src ? <img src={src} alt="" className="h-full w-full object-contain" draggable={false} />
        : <div className="grid h-full place-items-center text-[11px] text-[var(--muted)]">Rendering 3D…</div>}
    </div>
  );
}

function Garments() {
  const doc = useDoc();
  const [cat, setCat] = useState('All');
  const [q, setQ] = useState('');
  const cats = ['All', 'Realistic', 'T-shirts', 'Polo', 'Shirts', 'Long sleeve', 'Hoodies', 'Motocross', 'Bottoms'];
  const list = GARMENTS.filter((g) => (cat === 'All' || g.category === cat) && (g.name + ' ' + g.sub).toLowerCase().includes(q.toLowerCase()));
  return (
    <Modal title="Choose a garment" onClose={() => setUI({ modal: null })} width={760}>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="seg flex-wrap">{cats.map((c) => <button key={c} className={cat === c ? 'on' : ''} onClick={() => setCat(c)}>{c}</button>)}</div>
        <input className="inp !w-[200px]" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {list.map((g) => (
          <button
            key={g.id}
            onClick={() => { changeGarment(g.id); setUI({ modal: null }); toast(`${g.name} · ${g.sub}`); }}
            className={'flex flex-col rounded-2xl border p-3 text-left transition hover:border-[var(--accent)] hover:bg-[var(--panel2)] ' + (doc.garmentId === g.id ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--border)]')}
          >
            <div className="mb-2.5 h-[120px] overflow-hidden rounded-xl bg-[#2f4a3a] p-1"><Thumb id={g.id} /></div>
            <div className="text-[13.5px] font-extrabold tracking-wide text-[var(--accent-text)]">{g.name}</div>
            <div className="text-[12.5px] text-[var(--muted)]">{g.sub}</div>
          </button>
        ))}
        {!list.length && <div className="col-span-full py-10 text-center text-[var(--muted)]">No garments match your search.</div>}
      </div>
    </Modal>
  );
}

function Help() {
  const keys: [string, string][] = [
    ['V', 'Select tool'], ['H  /  hold Space', 'Hand (pan) tool'], ['I', 'Add image'], ['T', 'Add text'], ['S', 'Add shape'],
    ['Delete / Backspace', 'Delete selected layer'], ['Ctrl/⌘ + D', 'Duplicate layer'], ['Arrow keys', 'Nudge (Shift = ×10)'],
    ['Ctrl/⌘ + Z', 'Undo'], ['Ctrl/⌘ + Shift + Z  /  Ctrl + Y', 'Redo'], ['Ctrl/⌘ + S', 'Save project'],
    ['+  /  −', 'Zoom pattern'], ['0', 'Fit pattern to window'], ['Esc', 'Deselect'], ['Mouse wheel', 'Zoom (pattern & 3D)'],
    ['Right-drag in 3D', 'Pan 3D camera'], ['Shift + wheel', 'Pan pattern sideways'], ['?', 'Open this help'],
  ];
  return (
    <Modal title="Help & shortcuts" onClose={() => setUI({ modal: null })} width={700}>
      <div className="mb-5 grid gap-3 text-[13.5px] leading-relaxed text-[var(--text)] sm:grid-cols-2">
        {[
          ['1 · Pick a garment', 'Click the garment card in the 3D preview to switch between tees, polos, hoodies, pants and more.'],
          ['2 · Add artwork', 'Use Image / Text in the left toolbar or the Design tab. Drag, scale and rotate artwork on the flat pattern — the 3D model updates live.'],
          ['3 · Inside prints', 'Toggle Outside / Inside to place labels and prints on the inner surface, e.g. the back-neck tag.'],
          ['4 · Fabric & scene', 'Set colour, wash, material, wrinkles and lighting in Design; backdrop, hanger and neck label in Scene.'],
          ['5 · Export', 'Export → catalog renders, 360° video, GLB, print files, sublimation panels, SVG pattern and tech-pack PDF.'],
          ['6 · Save', 'Work autosaves in your browser. Use Save to download a project file and Open to load it again.'],
        ].map(([h, b]) => (
          <div key={h} className="rounded-xl border border-[var(--border)] bg-[var(--panel2)] p-3.5"><div className="mb-1 font-semibold text-[var(--accent-text)]">{h}</div>{b}</div>
        ))}
      </div>
      <div className="mb-2 text-[13px] font-bold uppercase tracking-wide text-[var(--muted)]">Keyboard shortcuts</div>
      <div className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
        {keys.map(([k, d]) => (
          <div key={k} className="flex items-center justify-between gap-3 text-[13px]"><span className="text-[var(--muted)]">{d}</span><kbd>{k}</kbd></div>
        ))}
      </div>
    </Modal>
  );
}

function Login() {
  const ui = useUI();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [name, setName] = useState('');
  const close = () => setUI({ modal: null });
  if (ui.user) {
    return (
      <Modal title="Your account" onClose={close} width={420}>
        <div className="mb-5 flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent)] text-lg font-bold text-white">{ui.user.name[0]?.toUpperCase()}</span>
          <div><div className="font-semibold">{ui.user.name}</div><div className="text-[13px] text-[var(--muted)]">{ui.user.email}</div></div>
        </div>
        <p className="mb-4 text-[13px] text-[var(--muted)]">Signed in locally. Your projects autosave in this browser; use Export → Save project file to keep a copy.</p>
        <button className="btn w-full" onClick={() => { setUI({ user: null, modal: null }); toast('Logged out'); }}>Log out</button>
      </Modal>
    );
  }
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) { toast('Enter a valid email address', 'err'); return; }
    if (pw.length < 6) { toast('Password must be at least 6 characters', 'err'); return; }
    setUI({ user: { email, name: name.trim() || email.split('@')[0] }, modal: null });
    toast(mode === 'in' ? 'Welcome back!' : 'Account created');
  };
  return (
    <Modal title={mode === 'in' ? 'Log in to BlankBuilder' : 'Create your account'} onClose={close} width={420}>
      <form onSubmit={submit} className="flex flex-col gap-3">
        {mode === 'up' && <input className="inp !h-11" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />}
        <input className="inp !h-11" type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
        <input className="inp !h-11" type="password" placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} />
        {mode === 'up' && <div className="rounded-lg bg-[var(--accent-soft)] px-3 py-2 text-[12.5px] text-[var(--accent-text)]">Sign up free: 30 credits to try</div>}
        <button className="btn primary tall" type="submit">{mode === 'in' ? 'Log in' : 'Sign up'}</button>
        <button type="button" className="text-[13px] text-[var(--accent-text)] hover:underline" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>
          {mode === 'in' ? 'No account yet? Sign up' : 'Already have an account? Log in'}
        </button>
        <p className="text-center text-[11.5px] text-[var(--muted)]">Demo build: accounts are stored locally in your browser.</p>
      </form>
    </Modal>
  );
}

function Catalog() {
  const [o, setO] = useState<CatalogOpts>({ views: ['front'], ratio: '4:5', size: 2000, format: 'png', transparent: false });
  const toggleView = (v: 'front' | 'back' | 'side') => setO((p) => ({ ...p, views: p.views.includes(v) ? p.views.filter((x) => x !== v) : [...p.views, v] }));
  return (
    <Modal title="Catalog render" onClose={() => setUI({ modal: null })} width={520}>
      <div className="flex flex-col gap-4 text-[13.5px]">
        <div>
          <div className="mb-1.5 font-semibold">Angles</div>
          <div className="flex gap-2">
            {(['front', 'back', 'side'] as const).map((v) => (
              <button key={v} className={'chip !px-4 !py-2 capitalize ' + (o.views.includes(v) ? '!border-[var(--accent)] !bg-[var(--accent-soft)] text-[var(--accent-text)]' : '')} onClick={() => toggleView(v)}>
                {o.views.includes(v) && <Icon n="check" s={14} />}{v}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between"><span className="font-semibold">Aspect ratio</span>
          <Segmented value={o.ratio} onChange={(ratio) => setO({ ...o, ratio })} options={[{ id: '1:1', label: '1:1' }, { id: '4:5', label: '4:5' }, { id: '3:2', label: '3:2' }]} /></div>
        <div className="flex items-center justify-between"><span className="font-semibold">Long side</span>
          <Segmented value={String(o.size) as '2000'} onChange={(v) => setO({ ...o, size: +v })} options={[{ id: '1200', label: '1200' }, { id: '2000', label: '2000' }, { id: '3000', label: '3000' }, { id: '4000', label: '4000' }] as { id: '2000'; label: string }[]} /></div>
        <div className="flex items-center justify-between"><span className="font-semibold">Format</span>
          <Segmented value={o.format} onChange={(format) => setO({ ...o, format })} options={[{ id: 'png', label: 'PNG' }, { id: 'jpeg', label: 'JPG' }, { id: 'webp', label: 'WebP' }]} /></div>
        <div className="flex items-center justify-between"><span className="font-semibold">Transparent background</span><Toggle on={o.transparent} onChange={(transparent) => setO({ ...o, transparent })} /></div>
        <button className="btn primary tall mt-1" disabled={!o.views.length} onClick={() => { setUI({ modal: null }); catalogRender(o); }}>
          <Icon n="camera" s={17} />Render {o.views.length} image{o.views.length > 1 ? 's' : ''}
        </button>
      </div>
    </Modal>
  );
}

export default function Modals() {
  const m = useUI().modal;
  if (m === 'garments') return <Garments />;
  if (m === 'help') return <Help />;
  if (m === 'login') return <Login />;
  if (m === 'catalog') return <Catalog />;
  return null;
}
