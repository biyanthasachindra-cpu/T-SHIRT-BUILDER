import { ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from '../lib/store';

// ------------------------------------------------------------------ icons
const P: Record<string, ReactNode> = {
  exit: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="M16 17l-5-5 5-5" /><path d="M11 12h10" transform="rotate(180 16 12)" /></>,
  shirt: <path d="M20.4 6.5 16 4a4 4 0 0 1-8 0L3.6 6.5a1 1 0 0 0-.5 1.2l1.2 3.4a1 1 0 0 0 1 .7H8V20a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-8.2h2.7a1 1 0 0 0 1-.7l1.2-3.4a1 1 0 0 0-.5-1.2Z" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  moon: <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4.2" /><path d="M12 17.5h.01" /></>,
  undo: <><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></>,
  redo: <><path d="m15 14 5-5-5-5" /><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" /></>,
  filePlus: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M12 18v-6M9 15h6" /></>,
  folder: <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.7-.9l-.8-1.2A2 2 0 0 0 7.9 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />,
  download: <><path d="M12 15V3" /><path d="m7 10 5 5 5-5" /><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /></>,
  chevDown: <path d="m6 9 6 6 6-6" />,
  chevRight: <path d="m9 6 6 6-6 6" />,
  chevUpDown: <path d="m7 15 5 5 5-5M7 9l5-5 5 5" />,
  cursor: <path d="M5 3l14 8-6.2 1.8L10.5 19z" fill="currentColor" />,
  hand: <><path d="M18 11V6a2 2 0 0 0-4 0v1" /><path d="M14 10V4a2 2 0 0 0-4 0v2" /><path d="M10 10.5V6a2 2 0 0 0-4 0v8" /><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-5.9-2.4L3.4 16a2 2 0 0 1 3.2-2.4L8 15" /></>,
  image: <><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21" /></>,
  type: <><path d="M4 7V4h16v3" /><path d="M9 20h6" /><path d="M12 4v16" /></>,
  square: <rect x="4" y="4" width="16" height="16" rx="2" />,
  grid: <g fill="currentColor" stroke="none"><circle cx="5" cy="5" r="1.5" /><circle cx="12" cy="5" r="1.5" /><circle cx="19" cy="5" r="1.5" /><circle cx="5" cy="12" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="19" cy="12" r="1.5" /><circle cx="5" cy="19" r="1.5" /><circle cx="12" cy="19" r="1.5" /><circle cx="19" cy="19" r="1.5" /></g>,
  minus: <path d="M5 12h14" />,
  plus: <path d="M5 12h14M12 5v14" />,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>,
  eyeOff: <><path d="M9.9 4.2A10 10 0 0 1 12 4c6.5 0 10 8 10 8a17 17 0 0 1-3.2 4.2M6.6 6.6A16 16 0 0 0 2 12s3.5 8 10 8a9.7 9.7 0 0 0 5.4-1.6" /><path d="M14.1 14.1a3 3 0 1 1-4.2-4.2M2 2l20 20" /></>,
  trash: <><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" /><path d="M10 11v6M14 11v6" /></>,
  copy: <><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></>,
  gauge: <><path d="m12 14 4-4" /><path d="M3.3 19a10 10 0 1 1 17.4 0" /></>,
  refresh: <><path d="M21 12a9 9 0 1 1-3-6.7L21 8" /><path d="M21 3v5h-5" /></>,
  flat: <><rect x="7" y="2.5" width="10" height="19" rx="2.2" /><path d="M10.5 18.5h3" /></>,
  hanger: <><path d="M12 7a2.2 2.2 0 1 0-2.2-2.2" /><path d="M12 7v2.2L3.4 15.5a1.4 1.4 0 0 0 .8 2.5h15.6a1.4 1.4 0 0 0 .8-2.5L12 9.2" /></>,
  pipette: <><path d="m2 22 1-1h3l9-9" /><path d="M3 21v-3l9-9" /><path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3z" /></>,
  bookmark: <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16Z" />,
  sliders: <><path d="M20 7h-9M14 17H5" /><circle cx="17" cy="17" r="3" /><circle cx="7" cy="7" r="3" /></>,
  reset: <><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></>,
  x: <path d="M18 6 6 18M6 6l12 12" />,
  check: <path d="M20 6 9 17l-5-5" />,
  lock: <><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  film: <><rect x="2" y="2" width="20" height="20" rx="2.2" /><path d="M7 2v20M17 2v20M2 12h20M2 7h5M2 17h5M17 17h5M17 7h5" /></>,
  file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /></>,
  box: <><path d="M21 8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4a2 2 0 0 0 1-1.7Z" /><path d="m3.3 7 8.7 5 8.7-5M12 22V12" /></>,
  layers: <><path d="m12 2 10 6-10 6L2 8z" /><path d="m2 16 10 6 10-6M2 12l10 6 10-6" /></>,
  flip: <><path d="M12 3v18" strokeDasharray="2 3" /><path d="M8 7 3 17h5zM16 7l5 10h-5z" /></>,
  bold: <path d="M6 4h8a4 4 0 0 1 0 8H6zM6 12h9a4 4 0 0 1 0 8H6z" />,
  italic: <path d="M19 4h-9M14 20H5M15 4 9 20" />,
  alignLeft: <path d="M3 6h18M3 12h12M3 18h16" />,
  alignCenter: <path d="M3 6h18M6 12h12M4 18h16" />,
  alignRight: <path d="M3 6h18M9 12h12M5 18h16" />,
  up: <path d="m18 15-6-6-6 6" />,
  down: <path d="m6 9 6 6 6-6" />,
  grip: <g fill="currentColor" stroke="none"><circle cx="9" cy="6" r="1.3" /><circle cx="15" cy="6" r="1.3" /><circle cx="9" cy="12" r="1.3" /><circle cx="15" cy="12" r="1.3" /><circle cx="9" cy="18" r="1.3" /><circle cx="15" cy="18" r="1.3" /></g>,
  camera: <><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z" /><circle cx="12" cy="13" r="3" /></>,
  rect: <rect x="4" y="6" width="16" height="12" />,
  rounded: <rect x="4" y="6" width="16" height="12" rx="4" />,
  circle: <circle cx="12" cy="12" r="8" />,
  triangle: <path d="M12 4 21 19H3z" />,
  star: <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />,
  heart: <path d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11Z" />,
  line: <path d="M4 12h16" />,
  diamond: <path d="m12 3 9 9-9 9-9-9z" />,
  link: <><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" /><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" /></>,
  play: <path d="m6 4 14 8-14 8z" fill="currentColor" />,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 16v-4M12 8h.01" /></>,
  mail: <><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-10 6L2 7" /></>,
};

export function Icon({ n, s = 18, className = '', sw = 1.8 }: { n: string; s?: number; className?: string; sw?: number }) {
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      {P[n]}
    </svg>
  );
}

export function Logo() {
  return (
    <div className="flex items-center gap-1.5 select-none">
      <div className="relative flex h-9 w-9 items-center justify-center">
        <svg viewBox="0 0 36 36" className="absolute inset-0 text-[var(--accent)]" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 3">
          <rect x="1.5" y="1.5" width="33" height="33" rx="2" />
        </svg>
        <svg viewBox="0 0 24 24" className="relative h-5 w-5 text-[var(--text)]" fill="currentColor">
          <path d="M20.4 6.5 16 4a4 4 0 0 1-8 0L3.6 6.5a1 1 0 0 0-.5 1.2l1.2 3.4a1 1 0 0 0 1 .7H8V20a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-8.2h2.7a1 1 0 0 0 1-.7l1.2-3.4a1 1 0 0 0-.5-1.2Z" />
        </svg>
      </div>
      <div className="text-[22px] font-extrabold tracking-tight leading-none">
        <span className="text-[var(--text)]">Blank</span>
        <span className="text-[var(--accent-text)]">Builder</span>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ controls
export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className={'tgl ' + (on ? 'on' : '')} onClick={() => onChange(!on)}>
      <span />
    </button>
  );
}

export function Row({ label, children, className = '' }: { label: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={'flex min-h-[34px] items-center justify-between gap-3 ' + className}>
      <div className="text-[13.5px] text-[var(--text)] leading-tight">{label}</div>
      {children}
    </div>
  );
}

export function ToggleRow({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return <Row label={label}><Toggle on={on} onChange={onChange} label={label} /></Row>;
}

export function SliderRow({ label, value, min, max, step, onChange, format, wrap }: {
  label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; format: (v: number) => string; wrap?: boolean;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="flex min-h-[34px] items-center gap-2">
      <div className={'text-[13.5px] leading-tight text-[var(--text)] ' + (wrap ? 'w-[74px]' : 'w-[88px]')}>{label}</div>
      <input
        type="range" className="rng flex-1" min={min} max={max} step={step} value={value}
        style={{ ['--p' as string]: pct + '%' }}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        onDoubleClick={() => undefined}
        aria-label={label}
      />
      <div className="w-[42px] text-right text-[13px] tabular-nums text-[var(--muted)]">{format(value)}</div>
    </div>
  );
}

export function Segmented<T extends string>({ options, value, onChange, className = '' }: {
  options: { id: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; className?: string;
}) {
  return (
    <div className={'seg ' + className}>
      {options.map((o) => (
        <button key={o.id} type="button" className={o.id === value ? 'on' : ''} onClick={() => onChange(o.id)}>{o.label}</button>
      ))}
    </div>
  );
}

export function Select({ value, options, onChange, width = 150, className = '', render }: {
  value: string; options: string[]; onChange: (v: string) => void; width?: number; className?: string; render?: (v: string) => string;
}) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState({ x: 0, y: 0, w: 0, up: false });
  useLayoutEffect(() => {
    if (!open || !btn.current) return;
    const r = btn.current.getBoundingClientRect();
    const h = Math.min(320, options.length * 34 + 10);
    const up = r.bottom + h > window.innerHeight - 8 && r.top > h;
    setPos({ x: r.left, y: up ? r.top - h - 4 : r.bottom + 4, w: Math.max(r.width, 140), up });
  }, [open, options.length]);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e.type === 'mousedown' && (e.target as HTMLElement).closest('[data-dd]')) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', close);
    window.addEventListener('resize', close);
    window.addEventListener('blur', close);
    const t0 = Date.now();
    const sc = (e: Event) => { if (Date.now() - t0 < 350) return; const t = e.target as HTMLElement | null; if (t && t.closest && t.closest('[data-dd]')) return; setOpen(false); };
    document.addEventListener('scroll', sc, true);
    return () => { document.removeEventListener('mousedown', close); window.removeEventListener('resize', close); window.removeEventListener('blur', close); document.removeEventListener('scroll', sc, true); };
  }, [open]);
  return (
    <>
      <button ref={btn} type="button" className={'sel ' + className} style={{ width }} onClick={() => setOpen((o) => !o)}>
        <span className="truncate">{render ? render(value) : value}</span>
        <Icon n="chevUpDown" s={14} className="shrink-0 text-[var(--muted)]" />
      </button>
      {open && createPortal(
        <div data-dd className="dd" style={{ left: pos.x, top: pos.y, width: pos.w, maxHeight: 320 }}>
          {options.map((o) => (
            <button key={o} type="button" className={o === value ? 'on' : ''} onClick={() => { onChange(o); setOpen(false); }}>
              <span>{render ? render(o) : o}</span>{o === value && <Icon n="check" s={14} />}
            </button>
          ))}
        </div>, document.body)}
    </>
  );
}

declare global { interface Window { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } } }

export function Swatches({ colors, value, onChange, picker = true }: { colors: string[]; value: string; onChange: (c: string) => void; picker?: boolean }) {
  const inp = useRef<HTMLInputElement>(null);
  const isPreset = colors.some((c) => c.toLowerCase() === value.toLowerCase());
  const eyedrop = async () => {
    if (!window.EyeDropper) { toast('Eyedropper is not supported in this browser — use the colour wheel instead', 'err'); inp.current?.click(); return; }
    try { const r = await new window.EyeDropper().open(); onChange(r.sRGBHex); } catch { /* cancelled */ }
  };
  return (
    <div className="flex flex-wrap items-center gap-[10px]">
      {colors.map((c) => (
        <button key={c} type="button" title={c} aria-label={c} className={'sw ' + (c.toLowerCase() === value.toLowerCase() ? 'on' : '')} style={{ background: c }} onClick={() => onChange(c)} />
      ))}
      {picker && (
        <>
          <button type="button" title="Custom colour" className={'sw wheel ' + (!isPreset ? 'on' : '')} onClick={() => inp.current?.click()} />
          <input ref={inp} type="color" className="sr-only" value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#888888'} onChange={(e) => onChange(e.target.value)} />
          <button type="button" title="Pick colour from screen" className="sw eye" onClick={eyedrop}><Icon n="pipette" s={15} /></button>
        </>
      )}
    </div>
  );
}

export function Modal({ title, onClose, children, width = 560 }: { title: ReactNode; onClose: () => void; children: ReactNode; width?: number }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal flex max-h-[88vh] w-full flex-col" style={{ maxWidth: width }}>
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-3.5">
          <div className="text-[15px] font-semibold">{title}</div>
          <button className="ibtn" onClick={onClose} aria-label="Close"><Icon n="x" s={18} /></button>
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
      </div>
    </div>, document.body);
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-2 mt-1 flex items-center justify-between">
      <div className="text-[15px] font-bold tracking-tight">{children}</div>
      {right}
    </div>
  );
}
