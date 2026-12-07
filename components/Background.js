'use client';
import { useEffect, useState } from 'react';
import { GrainGradient } from '@paper-design/shaders-react';

// Tło aplikacji: animowany GrainGradient (Paper Shaders) w kolorach z siata_design_system.md.
// Układ jak w presecie: 4 kolory (główny, jasny, akcent, głęboki) + colorBack.
// Ciemny (eksperyment): bordo #8F003E, liliowy #EBA8FF, szałwia #5D6B57, mgła #D5DFE1 na bazie #162A2C.
//   Część kolorów jest spoza palety design systemu — świadomy wybór do wypróbowania.
// Jasny: baza #FEFCF6, mgła #D6E0E2, kość słoniowa #FEFCF6, piasek #F4EFE6, mgła z nutą szałwii #C4CFCD.
const THEMES = {
  dark: { colorBack: '#162A2C', colors: ['#8F003E', '#EBA8FF', '#5D6B57', '#D5DFE1'], softness: 0.7 },
  light: { colorBack: '#FEFCF6', colors: ['#D6E0E2', '#FEFCF6', '#F4EFE6', '#C4CFCD'], softness: 0.56 },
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
      softness={p.softness}
      intensity={0.14}
      noise={0}
      scale={1.17}
      rotation={-296}
      speed={still ? 0 : 0.6}
      frame={STILL_FRAME}
      minPixelRatio={1}
      maxPixelCount={MAX_PIXELS}
    />
  );
}
