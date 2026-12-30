'use client';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Powiększone zdjęcie profilowe. Wyrasta z klikniętego kółka i do niego wraca.
// Zdjęcia mają 256 px (lib/avatar.js), więc większe byłyby rozmyte.
export default function PhotoZoom({ src, name, origin, onClosed }) {
  const layer = useRef(null);
  const closing = useRef(false);

  // Przesunięcie i skala, przy których duże zdjęcie leży dokładnie na kółku.
  const fromOrigin = (img) => {
    const a = origin.getBoundingClientRect();
    const b = img.getBoundingClientRect();
    if (!a.width || !b.width) return { transform: 'scale(.9)', borderRadius: '50%', opacity: 0 };
    const dx = a.left + a.width / 2 - (b.left + b.width / 2);
    const dy = a.top + a.height / 2 - (b.top + b.height / 2);
    return { transform: `translate(${dx}px, ${dy}px) scale(${a.width / b.width})`, borderRadius: '50%', opacity: 1 };
  };
  const SHOWN = { transform: 'none', borderRadius: '24px', opacity: 1 };

  useLayoutEffect(() => {
    const scrim = layer.current.querySelector('.zoom-scrim');
    const img = layer.current.querySelector('.zoom-img');
    const running = [];
    if (!still()) {
      running.push(scrim.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' }));
      running.push(img.animate([fromOrigin(img), SHOWN], { duration: 340, easing: 'cubic-bezier(.2,0,0,1)' }));
    }
    layer.current.querySelector('.zoom-close').focus({ preventScroll: true });
    return () => {
      running.forEach((a) => a.cancel());
      if (origin.isConnected) origin.focus({ preventScroll: true });
    };
  }, [origin]); // eslint-disable-line react-hooks/exhaustive-deps

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    if (still()) return onClosed();
    const scrim = layer.current.querySelector('.zoom-scrim');
    const img = layer.current.querySelector('.zoom-img');
    scrim.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' });
    img.animate([SHOWN, fromOrigin(img)], { duration: 240, easing: 'cubic-bezier(.3,0,.2,1)', fill: 'forwards' });
    setTimeout(onClosed, 250);
  };

  // Faza przechwytywania: Esc zamyka tylko podgląd, nie okno gracza pod nim.
  useEffect(() => {
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      close();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  return createPortal(
    <div className="zoom-layer" ref={layer} role="dialog" aria-modal="true" aria-label={`Zdjęcie: ${name}`}>
      <div className="zoom-scrim" onClick={close} />
      <img className="zoom-img" src={src} alt={`Zdjęcie profilowe: ${name}`} width="256" height="256" referrerPolicy="no-referrer" onClick={close} />
      <button type="button" className="zoom-close" onClick={close} aria-label="Zamknij podgląd zdjęcia">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
      </button>
    </div>,
    document.body,
  );
}
