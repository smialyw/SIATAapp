'use client';
import { useEffect, useRef, useState } from 'react';
import { GrainGradient } from '@paper-design/shaders-react';

// Tło aplikacji: animowany GrainGradient (Paper Shaders) w kolorach z siata_design_system.md.
// Układ jak w presecie: 4 kolory (główny, jasny, akcent, głęboki) + colorBack.
// Ciemny: baza #162A2C, szałwia #5E6C58, mgła #D6E0E2 (~16% na bazie = #354749), #2A4346, #1F373A.
// Jasny: baza #FEFCF6, mgła #D6E0E2, kość słoniowa #FEFCF6, piasek #F4EFE6, mgła z nutą szałwii #C4CFCD.
const THEMES = {
  dark: { colorBack: '#162A2C', colors: ['#5E6C58', '#354749', '#2A4346', '#1F373A'] },
  light: { colorBack: '#FEFCF6', colors: ['#D6E0E2', '#FEFCF6', '#F4EFE6', '#C4CFCD'] },
};

// Ogranicza rozdzielczość płótna, żeby nie męczyć GPU. Niżej nie schodzimy: ziarno na krawędziach
// gradientu jest rysowane co piksel i przy mniejszym płótnie robi się wyraźnie grubsze.
const MAX_PIXELS = 1280 * 800;
const STILL_FRAME = 6000;
const SPEED = 0.6;
// Ruch jest bardzo powolny, więc zamiast każdej klatki ekranu (60–120 Hz) rysujemy 30 klatek na sekundę.
// Każda klatka tła wymusza też ponowne rozmycie szklanych kart (backdrop-filter w jasnym motywie).
const FPS = 30;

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

  // Własna, przycięta pętla zamiast wbudowanej (ta rysuje co klatkę ekranu).
  // requestAnimationFrame sam staje, gdy karta jest ukryta; po powrocie czas nie „przeskakuje”.
  const ref = useRef(null);
  const frame = useRef(STILL_FRAME);
  useEffect(() => {
    if (still) return;
    let raf = 0;
    let last = 0;
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      if (!last) { last = now; return; }
      const dt = now - last;
      if (dt < 1000 / FPS - 2) return;
      last = now;
      const mount = ref.current?.paperShaderMount;
      if (!mount) return;
      frame.current += Math.min(dt, 100) * SPEED;
      mount.setFrame(frame.current);
    };
    const onVisible = () => { last = 0; };
    document.addEventListener('visibilitychange', onVisible);
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', onVisible); };
  }, [still]);

  const p = THEMES[theme];
  return (
    <GrainGradient
      ref={ref}
      id="bg"
      aria-hidden="true"
      colorBack={p.colorBack}
      colors={p.colors}
      shape="corners"
      softness={0.56}
      intensity={0.14}
      noise={0}
      scale={1.17}
      rotation={-296}
      speed={0}
      frame={STILL_FRAME}
      minPixelRatio={1}
      maxPixelCount={MAX_PIXELS}
    />
  );
}
