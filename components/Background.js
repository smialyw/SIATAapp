'use client';
import { useEffect, useState } from 'react';
import { GrainGradient } from '@paper-design/shaders-react';

// Tło aplikacji: animowany GrainGradient (Paper Shaders) w kolorach z siata_design_system.md.
// Ciemny: #162A2C / #1F373A / #5E6C58, jasny: #FEFCF6 / #F4EFE6 / #D6E0E2.
const THEMES = {
  dark: { colorBack: '#162A2C', colors: ['#1F373A', '#5E6C58', '#1B3133', '#2A4346'], noise: 0.18 },
  light: { colorBack: '#FEFCF6', colors: ['#F4EFE6', '#D6E0E2', '#FEFCF6', '#EAE6DC'], noise: 0.12 },
};

// Na telefonach ogranicza rozdzielczość płótna (tło i tak jest miękkie), żeby nie męczyć GPU.
const MAX_PIXELS = 1280 * 800;
const STILL_FRAME = 6000;

export default function Background() {
  const [theme, setTheme] = useState('dark');
  const [still, setStill] = useState(false);

  // Kolory idą za atrybutem data-theme na <html> (przełącza go zapamiętany motyw siata-theme).
  useEffect(() => {
    const el = document.documentElement;
    const read = () => setTheme(el.dataset.theme === 'light' ? 'light' : 'dark');
    read();
    const mo = new MutationObserver(read);
    mo.observe(el, { attributes: true, attributeFilter: ['data-theme'] });
    return () => mo.disconnect();
  }, []);

  // prefers-reduced-motion: zatrzymana, statyczna klatka.
  useEffect(() => {
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const read = () => setStill(mq.matches);
    read();
    mq.addEventListener('change', read);
    return () => mq.removeEventListener('change', read);
  }, []);

  const p = THEMES[theme];
  return (
    <GrainGradient
      id="bg"
      aria-hidden="true"
      colorBack={p.colorBack}
      colors={p.colors}
      shape="corners"
      softness={1}
      intensity={0.2}
      noise={p.noise}
      speed={still ? 0 : 0.25}
      frame={STILL_FRAME}
      minPixelRatio={1}
      maxPixelCount={MAX_PIXELS}
    />
  );
}
