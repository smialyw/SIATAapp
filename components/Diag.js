'use client';
import { useEffect, useRef, useState } from 'react';
import { BG_ANIM_KEY, BG_ANIM_EVENT } from './Background';

// Ukryty panel pomiarowy (adres z ?diag): liczba klatek na sekundę i najgorsza klatka
// w ostatnich 5 s oraz przełączniki, które po kolei wyłączają podejrzane efekty.
// Dzięki temu na prawdziwym telefonie widać, co szarpie, bez zgadywania.
export const DIAG_KEY = 'siata-diag';

const TOGGLES = [
  ['bg', 'Tło (gradient)', '#bg{display:none!important}'],
  ['grain', 'Ziarno', '#grain{display:none!important}'],
  ['anim', 'Animacje wejścia', '*:not([data-diag] *){animation:none!important}'],
  ['trans', 'Przejścia i hovery', '*:not([data-diag] *){transition:none!important}'],
  ['dock', 'Animacja dolnego menu', '.mainnav a,.nav-label,.nav-label>span,.mainnav svg{transition:none!important}'],
  ['shadow', 'Cienie', '*:not([data-diag] *){box-shadow:none!important}'],
];

export default function Diag({ onClose }) {
  const [off, setOff] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem(`${DIAG_KEY}-off`) || '[]'); } catch { return []; }
  });
  const [stats, setStats] = useState({ fps: 0, worst: 0, slow: 0 });
  const [open, setOpen] = useState(true);
  const [moving, setMoving] = useState(() => { try { return sessionStorage.getItem(BG_ANIM_KEY) === '1'; } catch { return false; } });
  const [long, setLong] = useState([]);
  const frames = useRef([]);

  useEffect(() => {
    let raf;
    let last = performance.now();
    let shownAt = last;
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      const dt = now - last;
      last = now;
      if (dt < 1000) frames.current.push([now, dt]);
      const from = now - 5000;
      while (frames.current.length && frames.current[0][0] < from) frames.current.shift();
      if (now - shownAt >= 500) {
        shownAt = now;
        const list = frames.current;
        const lastSec = list.filter(([t]) => t > now - 1000);
        setStats({
          fps: lastSec.length,
          worst: Math.round(Math.max(0, ...list.map(([, d]) => d))),
          slow: list.filter(([, d]) => d > 33).length,
        });
      }
    };
    raf = requestAnimationFrame(tick);
    // Chrome: długie klatki z rozbiciem na skrypty, styl+układ i resztę (malowanie, GPU).
    let observer;
    try {
      observer = new PerformanceObserver((list) => {
        const rows = list.getEntries().map((e) => {
          const scripts = Math.round(e.scripts.reduce((n, x) => n + x.duration, 0));
          const layout = e.styleAndLayoutStart ? Math.round(e.startTime + e.duration - e.styleAndLayoutStart) : 0;
          const top = [...e.scripts].sort((a, b) => b.duration - a.duration)[0];
          const who = top ? (top.sourceFunctionName || top.invoker || '').slice(0, 28) : '';
          const total = Math.round(e.duration);
          return `${total} ms = skrypty ${scripts} + styl/układ ${layout} + reszta ${Math.max(0, total - scripts - layout)}${who ? ` (${who})` : ''}`;
        });
        setLong((old) => [...rows.reverse(), ...old].slice(0, 5));
      });
      observer.observe({ type: 'long-animation-frame', buffered: false });
    } catch { /* Safari i starsze przeglądarki nie mają tego API */ }
    return () => { cancelAnimationFrame(raf); observer?.disconnect(); };
  }, []);

  const toggle = (key) => {
    const next = off.includes(key) ? off.filter((k) => k !== key) : [...off, key];
    setOff(next);
    try { sessionStorage.setItem(`${DIAG_KEY}-off`, JSON.stringify(next)); } catch {}
  };
  // Ruchome tło: domyślnie nieruchome, tu można je włączyć na czas pomiaru (do końca karty).
  const setMotion = (on) => {
    setMoving(on);
    try { if (on) sessionStorage.setItem(BG_ANIM_KEY, '1'); else sessionStorage.removeItem(BG_ANIM_KEY); } catch {}
    dispatchEvent(new Event(BG_ANIM_EVENT));
  };
  const close = () => { if (moving) setMotion(false); onClose(); };
  const css = TOGGLES.filter(([key]) => off.includes(key)).map(([, , rule]) => rule).join('\n');

  return (
    <>
      <style>{css}</style>
      <aside data-diag style={{ position: 'fixed', top: 'calc(env(safe-area-inset-top, 0px) + 8px)', left: 8, zIndex: 99999, width: open ? 250 : 'auto', padding: 10, borderRadius: 12, background: 'rgba(8,16,17,.92)', color: '#FEFCF6', fontSize: 12, lineHeight: '16px', boxShadow: '0 6px 20px rgba(0,0,0,.4)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{stats.fps} kl./s · najgorsza {stats.worst} ms · wolne {stats.slow}</strong>
          <button type="button" onClick={() => setOpen(!open)} style={{ minWidth: 44, minHeight: 32, color: 'inherit', textDecoration: 'underline' }}>{open ? 'zwiń' : 'więcej'}</button>
        </div>
        {open && (
          <>
            <p style={{ margin: '6px 0 8px', opacity: .75 }}>Zaznacz, co wyłączyć, i sprawdź, czy płynniej. Okno 5 s, „wolne” = klatki dłuższe niż 33 ms. Ekran {Math.round(innerWidth)}×{Math.round(innerHeight)} @{devicePixelRatio}x.</p>
            {TOGGLES.map(([key, label, , verb = 'wyłącz']) => (
              <label key={key} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 36 }}>
                <input type="checkbox" checked={off.includes(key)} onChange={() => toggle(key)} style={{ width: 20, height: 20 }} />
                {verb}: {label}
              </label>
            ))}
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 36 }}>
              <input type="checkbox" checked={moving} onChange={(e) => setMotion(e.target.checked)} style={{ width: 20, height: 20 }} />
              włącz: Ruchome tło
            </label>
            <p style={{ margin: '8px 0 2px', opacity: .75 }}>Najdłuższe klatki (Chrome):</p>
            {long.length ? long.map((row, i) => <div key={i} style={{ fontSize: 11, lineHeight: '14px', fontVariantNumeric: 'tabular-nums' }}>{row}</div>) : <div style={{ opacity: .6 }}>brak (albo przeglądarka tego nie wspiera)</div>}
            <button type="button" onClick={close} style={{ marginTop: 6, minHeight: 36, color: 'inherit', textDecoration: 'underline' }}>zamknij panel</button>
          </>
        )}
      </aside>
    </>
  );
}
