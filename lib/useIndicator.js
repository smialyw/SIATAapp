'use client';
import { useLayoutEffect, useRef } from 'react';

// Przesuwany wskaźnik aktywnej zakładki (nawigacja, przełączniki dni, zakładki panelu
// i logowania). Mierzy aktywny element i zapisuje jego położenie w zmiennych CSS
// kontenera: --ind-x, --ind-y, --ind-w, --ind-h. Sam ruch robi CSS (.ind, token --t-move); pasek ma 1 px szerokości i rozciąga go scaleX(--ind-sx),
// dzięki czemu animacja idzie samym transformem (bez układu i malowania).
// Pierwsze ustawienie i zmiany rozmiaru są bez animacji (data-ind="still"),
// zmiana aktywnej zakładki jest animowana (data-ind="ready").
const ACTIVE = '[aria-selected="true"],[aria-current="page"]';

export function useIndicator(key) {
  const ref = useRef(null);

  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return undefined;
    let frame = 0;

    const place = () => {
      const on = box.querySelector(ACTIVE);
      const s = box.style;
      if (!on || !on.offsetWidth) { s.setProperty('--ind-o', '0'); return; }
      s.setProperty('--ind-x', `${on.offsetLeft}px`);
      s.setProperty('--ind-y', `${on.offsetTop}px`);
      s.setProperty('--ind-w', `${on.offsetWidth}px`);
      s.setProperty('--ind-sx', String(on.offsetWidth)); // liczba bez jednostki: skala poziomego paska 1 px
      s.setProperty('--ind-h', `${on.offsetHeight}px`);
      s.setProperty('--ind-o', '1');
    };
    const still = () => {
      box.dataset.ind = 'still';
      place();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => { box.dataset.ind = 'ready'; }); });
    };

    if (box.dataset.ind === 'ready') place(); else still();
    // ResizeObserver woła się też od razu po podpięciu: reagujemy tylko na prawdziwą zmianę rozmiaru.
    let size = `${box.offsetWidth}x${box.offsetHeight}`;
    const ro = new ResizeObserver(() => {
      const next = `${box.offsetWidth}x${box.offsetHeight}`;
      if (next !== size) { size = next; still(); }
    });
    ro.observe(box);
    let alive = true;
    if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (alive) still(); });
    return () => { alive = false; ro.disconnect(); cancelAnimationFrame(frame); };
  }, [key]);

  return ref;
}
