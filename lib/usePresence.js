'use client';
import { useEffect, useState } from 'react';

// Czas zamykania wg tokenu surface-exit (150 ms) z siata_design_system.md.
export const EXIT_MS = 150;

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Wspólna obsługa animacji zamykania: element zostaje w DOM jeszcze EXIT_MS po
// zamknięciu, z flagą `closing` (klasa .is-closing uruchamia animację wyjścia).
// `value` może być wartością logiczną albo obiektem (np. wybrany trening):
// w trakcie zamykania zwracamy ostatnią wartość, żeby treść okna nie znikła.
export function usePresence(value, ms = EXIT_MS) {
  const [kept, setKept] = useState(value || null);
  if (value && value !== kept) setKept(value);
  const closing = !value && !!kept;

  useEffect(() => {
    if (!closing) return undefined;
    const timer = setTimeout(() => setKept(null), reducedMotion() ? 0 : ms);
    return () => clearTimeout(timer);
  }, [closing, ms]);

  return [value || kept, closing];
}

// Animowane zamykanie elementu <details>: podpinamy pod onClick w <summary>.
// Otwieranie zostaje natywne (animuje je CSS), zamknięcie czeka EXIT_MS.
export function closeDetailsSmoothly(event) {
  const details = event.currentTarget.parentElement;
  if (!details?.open || reducedMotion()) return;
  event.preventDefault();
  if (details.classList.contains('is-closing')) return;
  details.classList.add('is-closing');
  setTimeout(() => { details.classList.remove('is-closing'); details.open = false; }, EXIT_MS);
}
