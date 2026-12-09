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

// Tło jest miękkie, więc nie potrzebuje ani pełnej rozdzielczości, ani 60 klatek na sekundę.
// Rysujemy je sami (speed={0} + setFrame), bo biblioteka odświeża tyle razy, ile ma ekran (u kogoś 120–144 Hz).
// Stopnie jakości: liczba klatek na sekundę i liczba pikseli płótna. Gdy strona zaczyna szarpać,
// przechodzimy na niższy stopień, a po ostatnim zostaje nieruchoma klatka.
const TIERS = [
  { fps: 30, px: 300000 },
  { fps: 24, px: 160000 },
  { fps: 15, px: 80000 },
];
const STILL_FRAME = 6000;
// Domyślnie tło jest nieruchome (rysowane raz). Ruch włącza się tylko w panelu pomiarowym (adres z ?diag),
// przełącznik „Ruchome tło”, i trwa do końca karty (sessionStorage, zdarzenie BG_ANIM_EVENT).
export const BG_ANIM_KEY = 'siata-bg-anim';
export const BG_ANIM_EVENT = 'siata-bg-anim';
// Nieruchome tło rysuje się raz i trafia do obrazu, więc może mieć prawie natywną rozdzielczość
// (bez tego na ekranie 2× miękki gradient wyglądał na rozpikselowany).
const STILL_PX = 2200000;
const SPEED = 0.7;
const STORE = 'siata-bg-tier';

// Telefony i słabsze komputery od razu zaczynają od drugiego stopnia; zapamiętany stopień ma pierwszeństwo.
function startTier() {
  try {
    const saved = Number(sessionStorage.getItem(STORE));
    if (sessionStorage.getItem(STORE) !== null && saved >= 0 && saved <= TIERS.length) return saved;
  } catch {}
  const weak = matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
  return weak ? 1 : 0;
}

export default function Background() {
  const [theme, setTheme] = useState('dark');
  const [still, setStill] = useState(false);
  const [animated, setAnimated] = useState(false);
  const [tier, setTier] = useState(() => (typeof window === 'undefined' ? 0 : startTier()));
  const saver = useRef(false);
  // Nieruchome tło jako zwykłe obrazy, po jednym na motyw: { dark, light, ratio }.
  const [images, setImages] = useState({ dark: null, light: null, ratio: 0 });

  // Kolory idą za atrybutem data-theme na <html> (przełącza go zapamiętany motyw siata-theme).
  useEffect(() => {
    const el = document.documentElement;
    const read = () => setTheme(el.dataset.theme === 'light' ? 'light' : 'dark');
    read();
    const mo = new MutationObserver(read);
    mo.observe(el, { attributes: true, attributeFilter: ['data-theme'] });
    return () => mo.disconnect();
  }, []);

  // Ruchome tło włączone z panelu ?diag. Przy włączeniu próbujemy od najwyższego stopnia jakości (zapamiętany stopień kasujemy).
  useEffect(() => {
    const read = () => {
      let on = false;
      try { on = sessionStorage.getItem(BG_ANIM_KEY) === '1'; } catch {}
      if (on) { try { sessionStorage.removeItem(STORE); } catch {} setTier(startTier()); }
      setAnimated(on);
    };
    read();
    addEventListener(BG_ANIM_EVENT, read);
    return () => removeEventListener(BG_ANIM_EVENT, read);
  }, []);

  // prefers-reduced-motion: zatrzymana, statyczna klatka.
  useEffect(() => {
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const read = () => setStill(mq.matches);
    read();
    mq.addEventListener('change', read);
    return () => mq.removeEventListener('change', read);
  }, []);

  // Własna pętla: rysujemy najwyżej TIERS[tier].fps razy na sekundę, nie rysujemy podczas przewijania
  // (a także ok. 0,9 s po dotknięciu, żeby nie ścigać się z animacjami interfejsu) i schodzimy o stopień niżej, gdy co dziesiąta klatka przeglądarki trwa ponad 50 ms.
  const frozen = !animated || still || tier >= TIERS.length;
  useEffect(() => {
    saver.current = !!navigator.connection?.saveData;
    if (frozen || saver.current) return undefined;
    const el = document.getElementById('bg');
    const interval = 1000 / TIERS[tier].fps;
    let raf;
    let time = STILL_FRAME;
    let last = performance.now();
    let drawn = last;
    let pausedUntil = 0;
    let frames = 0;
    let slow = 0;
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      const mount = el?.paperShaderMount;
      const dt = now - last;
      last = now;
      if (!mount || dt > 1000) return; // jeszcze się ładuje albo karta wróciła z tła
      if (now < pausedUntil) return;
      frames += 1;
      if (dt > 50) slow += 1;
      if (frames >= 120) {
        if (slow >= 12) {
          const next = tier + 1;
          try { sessionStorage.setItem(STORE, String(next)); } catch {}
          setTier(next);
          return;
        }
        frames = 0;
        slow = 0;
      }
      if (now - drawn < interval - 4) return;
      time += Math.min(now - drawn, 100) * SPEED;
      drawn = now;
      mount.setFrame(time);
    };
    const pause = () => { pausedUntil = Math.max(pausedUntil, performance.now() + 200); };
    // Dotknięcie, kliknięcie albo klawisz zwykle startuje animację interfejsu (zmiana ekranu, dnia, okno).
    const pauseForUi = () => { pausedUntil = Math.max(pausedUntil, performance.now() + 900); };
    raf = requestAnimationFrame(tick);
    addEventListener('scroll', pause, { passive: true, capture: true });
    addEventListener('wheel', pause, { passive: true });
    addEventListener('touchmove', pause, { passive: true });
    addEventListener('pointerdown', pauseForUi, { passive: true, capture: true });
    addEventListener('click', pauseForUi, { passive: true, capture: true });
    addEventListener('keydown', pauseForUi, { passive: true, capture: true });
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('scroll', pause, { capture: true });
      removeEventListener('wheel', pause);
      removeEventListener('touchmove', pause);
      removeEventListener('pointerdown', pauseForUi, { capture: true });
      removeEventListener('click', pauseForUi, { capture: true });
      removeEventListener('keydown', pauseForUi, { capture: true });
    };
  }, [tier, frozen]);

  // Nieruchome tło nie potrzebuje żywego kontekstu WebGL: rysujemy klatkę raz i zapisujemy ją jako obraz.
  // Najpierw bieżący motyw (na żywym płótnie), potem w tle drugi (na ukrytym płótnie #bg-bake).
  // Gdy są oba, zmiana motywu to czysty CSS ([data-theme] pokazuje właściwy obraz), więc dzieje się
  // w tej samej klatce co reszta strony i wchodzi w przejście widoku (View Transition) bez mrugnięcia.
  const other = theme === 'light' ? 'dark' : 'light';
  const want = !images[theme] ? theme : !images[other] ? other : null;
  useEffect(() => {
    if (!frozen || !want) return undefined;
    const ratio = innerWidth / innerHeight;
    const id = want === theme ? 'bg' : 'bg-bake';
    let raf;
    let tries = 0;
    let dead = false;
    const attempt = () => {
      if (dead || ++tries > 240) return;
      const el = document.getElementById(id);
      const mount = el?.paperShaderMount;
      const canvas = el?.querySelector?.('canvas');
      // Płótno zaczyna od domyślnych 300×150; czekamy, aż biblioteka dopasuje je do ekranu (ten sam kształt co tło).
      const sized = canvas && Math.abs(canvas.width / canvas.height - el.clientWidth / el.clientHeight) < 0.05 && canvas.width > 300;
      if (!mount || !sized) { raf = requestAnimationFrame(attempt); return; }
      mount.setFrame(STILL_FRAME); // rysuje od razu; w tym samym zadaniu bufor da się jeszcze odczytać
      canvas.toBlob((blob) => {
        if (dead) return;
        if (!blob || blob.size < 8000) { raf = requestAnimationFrame(attempt); return; } // pusta klatka: próbujemy jeszcze raz
        setImages((prev) => ({ ...prev, [want]: URL.createObjectURL(blob), ratio }));
      }, 'image/png');
    };
    raf = requestAnimationFrame(attempt);
    return () => { dead = true; cancelAnimationFrame(raf); };
  }, [frozen, want, theme]);
  // Mocno zmieniony kształt okna (obrót telefonu): rysujemy tło od nowa.
  useEffect(() => {
    let timer;
    const check = () => {
      clearTimeout(timer);
      timer = setTimeout(() => setImages((prev) => {
        if (!prev.ratio || Math.abs(prev.ratio - innerWidth / innerHeight) / prev.ratio < 0.2) return prev;
        [prev.dark, prev.light].forEach((url) => url && URL.revokeObjectURL(url));
        return { dark: null, light: null, ratio: 0 };
      }), 500);
    };
    addEventListener('resize', check);
    return () => { clearTimeout(timer); removeEventListener('resize', check); };
  }, []);

  const shader = (id, name, extra = {}) => (
    <GrainGradient
      key={id + name}
      id={id}
      aria-hidden="true"
      colorBack={THEMES[name].colorBack}
      colors={THEMES[name].colors}
      shape="corners"
      softness={0.56}
      intensity={0.14}
      noise={0}
      scale={1.17}
      rotation={-296}
      speed={0}
      frame={STILL_FRAME}
      minPixelRatio={1}
      maxPixelCount={frozen ? STILL_PX : TIERS[Math.min(tier, TIERS.length - 1)].px}
      {...extra}
    />
  );

  if (frozen && images[theme]) {
    return (
      <>
        <div id="bg" aria-hidden="true">
          {['dark', 'light'].map((name) => images[name] && <div key={name} className={`bg-img bg-${name}`} style={{ backgroundImage: `url(${images[name]})` }} />)}
        </div>
        {want && shader('bg-bake', want)}
      </>
    );
  }
  return shader('bg', theme);
}
