'use client';
import { useEffect } from 'react';

const FIELD = 'textarea, input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=button]):not([type=submit])';

// Klawiatura ekranowa zasłania dół strony, a przeglądarka nie zawsze sama przewija
// do pola. Gdy się otworzy: <html> dostaje klasę kb-open i wymiary widocznej części
// (--vv-top, --vv-h), a pole z fokusem ląduje na jej środku.
export function useKeyboardAware() {
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return undefined;
    const root = document.documentElement;
    let timer;

    const field = () => (document.activeElement?.matches?.(FIELD) ? document.activeElement : null);

    function measure() {
      // view.scale: samo przybliżenie palcami nie może udawać klawiatury.
      // Największa z dwóch wysokości: część przeglądarek przy klawiaturze skraca innerHeight.
      const full = Math.max(window.innerHeight, root.clientHeight);
      const open = !!field() && full - view.height * view.scale > 150;
      root.style.setProperty('--vv-top', `${view.offsetTop}px`);
      root.style.setProperty('--vv-h', `${view.height}px`);
      root.classList.toggle('kb-open', open);
      return open;
    }

    function reveal() {
      const el = field();
      if (!measure() || !el) return;
      // Cały blok edycji (etykieta, pole, ✓ i ✕); w oknie dialogowym przewija się samo okno.
      const block = el.closest('.adm-loc') || el;
      const box = block.getBoundingClientRect().height < view.height ? block : el;
      const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      box.scrollIntoView({ block: 'nearest' });
      const rect = box.getBoundingClientRect();
      const delta = rect.top + rect.height / 2 - (view.offsetTop + view.height / 2);
      if (!el.closest('.adm-overlay')) window.scrollBy({ top: delta, behavior: smooth ? 'smooth' : 'auto' });
    }

    // Klawiatura wysuwa się chwilę po fokusie, więc czekamy, aż wymiary się ustalą.
    function later() {
      clearTimeout(timer);
      timer = setTimeout(reveal, 250);
    }

    view.addEventListener('resize', later);
    view.addEventListener('scroll', measure);
    document.addEventListener('focusin', later);
    document.addEventListener('focusout', later);
    return () => {
      clearTimeout(timer);
      view.removeEventListener('resize', later);
      view.removeEventListener('scroll', measure);
      document.removeEventListener('focusin', later);
      document.removeEventListener('focusout', later);
      root.classList.remove('kb-open');
    };
  }, []);
}
