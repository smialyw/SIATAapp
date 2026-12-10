'use client';
import { useEffect, useRef } from 'react';

// Przesunięcie palcem w lewo/prawo przełącza główne zakładki (Treningi → Profil → Panel Admina).
// Lekko i bez zależności: tylko touchstart/touchend, pasywne, więc nie blokują przewijania.
// Gest jest ignorowany, gdy zaczyna się w polu formularza, w oknie (aria-modal),
// w elemencie przewijanym w poziomie, w elemencie z touch-action:none (kadrowanie zdjęcia),
// w elemencie z data-no-swipe albo przy samej krawędzi ekranu (gest „wstecz” w systemie).

const MIN_DX = 70;        // px: minimalne przesunięcie w poziomie
const RATIO = 2;          // poziomo musi być co najmniej 2× więcej niż w pionie
const MAX_MS = 700;       // dłuższe przeciągnięcie to raczej czytanie/przewijanie
const EDGE = 24;          // px od krawędzi ekranu zostawiamy systemowi

function blocked(el) {
  if (document.querySelector('[aria-modal="true"]')) return true;
  for (let n = el; n && n !== document.body && n.nodeType === 1; n = n.parentElement) {
    if (n.matches('input,textarea,select,[contenteditable=""],[contenteditable="true"],[data-no-swipe]')) return true;
    const cs = getComputedStyle(n);
    if (cs.touchAction === 'none' || cs.touchAction === 'pan-x') return true;
    if ((cs.overflowX === 'auto' || cs.overflowX === 'scroll') && n.scrollWidth > n.clientWidth + 1) return true;
  }
  return false;
}

export default function useSwipeNav({ enabled, hrefs, path, go }) {
  const cfg = useRef({ enabled, hrefs, path, go });
  cfg.current = { enabled, hrefs, path, go };

  useEffect(() => {
    let start = null;
    const onStart = (e) => {
      start = null;
      const c = cfg.current;
      if (!c.enabled || e.touches.length !== 1 || !c.hrefs.includes(c.path)) return;
      const t = e.touches[0];
      if (t.clientX < EDGE || t.clientX > innerWidth - EDGE) return;
      if (blocked(e.target)) return;
      start = { x: t.clientX, y: t.clientY, at: Date.now() };
    };
    const onMove = (e) => { if (start && e.touches.length !== 1) start = null; };
    const onEnd = (e) => {
      if (!start) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - start.x, dy = t.clientY - start.y, ms = Date.now() - start.at;
      start = null;
      if (Math.abs(dx) < MIN_DX || Math.abs(dx) < RATIO * Math.abs(dy) || ms > MAX_MS) return;
      if (String(getSelection?.() || '').length) return;
      const c = cfg.current;
      const i = c.hrefs.indexOf(c.path);
      const j = dx < 0 ? i + 1 : i - 1;
      if (j < 0 || j >= c.hrefs.length) return;
      c.go(c.hrefs[j], dx < 0 ? 1 : -1);
    };
    const onCancel = () => { start = null; };
    addEventListener('touchstart', onStart, { passive: true });
    addEventListener('touchmove', onMove, { passive: true });
    addEventListener('touchend', onEnd, { passive: true });
    addEventListener('touchcancel', onCancel, { passive: true });
    return () => {
      removeEventListener('touchstart', onStart);
      removeEventListener('touchmove', onMove);
      removeEventListener('touchend', onEnd);
      removeEventListener('touchcancel', onCancel);
    };
  }, []);
}
