import { useState } from 'react';

const KEY = 'bb_cookie_consent';

/** Cookie notice shown once; the choice is remembered in localStorage. */
export default function CookieBanner() {
  const [open, setOpen] = useState(() => {
    try { return localStorage.getItem(KEY) === null; } catch { return false; }
  });
  if (!open) return null;
  const choose = (v: 'allow' | 'decline') => {
    try { localStorage.setItem(KEY, v); } catch { /* storage unavailable */ }
    setOpen(false);
  };
  return (
    <div className="fixed bottom-4 right-4 z-[90] flex max-w-[360px] flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--panel2)] p-4 text-[13px] shadow-2xl">
      <div className="text-[var(--muted)]">
        We use cookies to see how people use BlankBuilder and to measure our ads. Is that okay?
        {' '}<a className="text-[var(--accent-text)] hover:underline" href="https://blankbuilder.app/privacy" target="_blank" rel="noreferrer">Privacy</a>
      </div>
      <div className="flex justify-end gap-2">
        <button className="btn !h-9" onClick={() => choose('decline')}>Decline</button>
        <button className="btn primary !h-9" onClick={() => choose('allow')}>Allow</button>
      </div>
    </div>
  );
}
