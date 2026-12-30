'use client';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { supabase } from '../lib/supabase';
import { WARSAW, money, recentWeeks } from '../lib/schedule';
import { playerStats, plural, useMyTrainings } from '../lib/trainings';
import PhotoZoom from './PhotoZoom';

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const wide = () => window.matchMedia('(min-width: 900px)').matches;
const hidden = () => (wide() ? { transform: 'translateY(16px) scale(.96)', opacity: 0 } : { transform: 'translateY(100%)', opacity: 1 });
const SHOWN = { transform: 'none', opacity: 1 };
const shortDate = (key) => new Intl.DateTimeFormat('pl-PL', { timeZone: 'UTC', day: 'numeric', month: '2-digit' }).format(new Date(`${key}T00:00:00Z`));

// Licznik zapisuje tekst bezpośrednio w węźle: bez renderu Reacta w każdej klatce.
function CountUp({ value }) {
  const node = useRef(null);
  useEffect(() => {
    const el = node.current;
    if (!el) return undefined;
    if (still()) { el.textContent = value; return undefined; }
    let frame;
    const start = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - start) / 500);
      el.textContent = Math.round(value * (1 - (1 - k) ** 3));
      if (k < 1) frame = requestAnimationFrame(step);
    };
    el.textContent = 0;
    frame = requestAnimationFrame(step);
    const done = setTimeout(() => { el.textContent = value; }, 700); // karta w tle nie dostaje klatek
    return () => { cancelAnimationFrame(frame); clearTimeout(done); };
  }, [value]);
  return <span ref={node}>0</span>;
}

function Stats({ userId }) {
  const data = useMyTrainings(userId, 420, true); // wynik dopiero po animacji wejścia okna
  const { ready, played, spent, streak } = useMemo(() => playerStats(data), [data]);
  const weeks = useMemo(() => recentWeeks(data.calendar, data.items || []), [data]);
  const total = weeks.reduce((n, w) => n + w.days.filter(Boolean).length, 0);
  if (data.error) return <p className="player-empty" role="alert">Nie udało się pobrać statystyk. Zamknij okno i spróbuj ponownie.</p>;
  return (
    <>
      <dl className="player-stats player-in" style={{ '--d': '180ms' }} aria-busy={!ready}>
        <div>
          <dt>rozegrane treningi</dt>
          <dd className="num">{ready ? <CountUp value={played} /> : '–'}</dd>
        </div>
        <div>
          <dt>seria</dt>
          <dd><span className="num">{ready ? <CountUp value={streak} /> : '–'}</span><small>{plural(ready ? streak : 0, 'tydzień', 'tygodnie', 'tygodni')} z rzędu</small></dd>
        </div>
        <div className="is-money">
          <dt>wydane na treningi</dt>
          <dd className="num">{ready ? money(spent) : '–'}</dd>
        </div>
      </dl>
      <div className="player-weeks player-in" style={{ '--d': '240ms' }}>
        <h3>ostatnie 8 tygodni</h3>
        <div className="player-grid" role="img" aria-label={ready ? `Ostatnie 8 tygodni, rozegrane treningi: ${total}` : 'Ładowanie historii'}>
          <em style={{ gridRow: 1 }}>pon</em>
          <em style={{ gridRow: 2 }}>wt</em>
          {weeks.map((week, i) => week.days.map((on, day) => (
            <span key={`${week.key}-${day}`} style={{ gridColumn: i + 2, gridRow: day + 1, '--d': `${i * 45}ms` }}
              className={`player-cell ${ready ? 'is-in' : ''} ${ready && week.before ? 'is-before' : ''} ${on ? 'is-played' : ''} ${on && week.streak ? 'is-streak' : ''}`} />
          )))}
          <time style={{ gridColumn: '2 / span 3' }}>{shortDate(weeks[0].key)}</time>
          <time style={{ gridColumn: '7 / span 3', justifySelf: 'end' }}>{shortDate(weeks[weeks.length - 1].key)}</time>
        </div>
        <div className="player-legend" aria-hidden="true">
          <span><i />w obecnej serii</span>
          <span><i className="is-played" />wcześniej</span>
        </div>
      </div>
    </>
  );
}

export default function PlayerModal({ player, onClosed }) {
  const { signup, name, initials, origin } = player;
  const guest = !!signup.guest_name || !signup.user_id;
  const avatar = guest ? null : signup.profile?.avatar_url;
  const month = (iso) => new Intl.DateTimeFormat('pl-PL', { timeZone: WARSAW, month: 'long', year: 'numeric' }).format(new Date(iso));
  const [since, setSince] = useState(() => (signup.profile?.created_at ? month(signup.profile.created_at) : ''));
  const layer = useRef(null);
  const closing = useRef(false);
  const [zoom, setZoom] = useState(null); // kółko, z którego wyrasta powiększone zdjęcie

  useEffect(() => {
    if (guest || since) return; // zwykle data jest już w danych listy; pytamy bazę tylko, gdy jej brakuje
    supabase.from('profiles').select('created_at').eq('id', signup.user_id).maybeSingle().then(({ data }) => {
      if (data?.created_at) setSince(month(data.created_at));
    });
  }, [guest, signup.user_id]); // eslint-disable-line react-hooks/exhaustive-deps

  const parts = () => ({
    scrim: layer.current.querySelector('.player-scrim'),
    win: layer.current.querySelector('.player-win'),
  });

  useLayoutEffect(() => {
    const { scrim, win } = parts();
    const page = document.querySelector('.wrap');
    const root = document.documentElement;
    const overflow = root.style.overflow;
    let locked = false;
    // Blokada tła (inert + brak przewijania) przelicza całe drzewo strony, więc dopiero po animacji wejścia.
    const lock = () => { if (locked) return; locked = true; root.style.overflow = 'hidden'; if (page) page.inert = true; };

    const running = [];
    if (!still()) {
      running.push(scrim.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' }));
      const entering = win.animate([hidden(), SHOWN], { duration: 360, easing: 'cubic-bezier(.2,0,0,1)' });
      running.push(entering);
      entering.finished.then(lock, () => {});
    } else lock();
    win.focus({ preventScroll: true });

    return () => {
      running.forEach((a) => a.cancel());
      locked = true;
      root.style.overflow = overflow;
      if (page) page.inert = false;
      if (origin.isConnected) origin.focus({ preventScroll: true });
    };
  }, [origin]);

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    if (still()) return onClosed();
    const { scrim, win } = parts();
    scrim.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, fill: 'forwards' });
    win.animate([SHOWN, hidden()], { duration: 240, easing: 'cubic-bezier(.3,0,1,1)', fill: 'forwards' });
    setTimeout(onClosed, 260);
  };

  useEffect(() => {
    const onKey = (event) => { if (event.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return createPortal(
    <div className="player-layer" ref={layer}>
      <div className="player-scrim" onClick={close} />
      <section className="player-win" role="dialog" aria-modal="true" aria-labelledby="player-name" tabIndex={-1}>
        <button type="button" className="player-close" onClick={close} aria-label="Zamknij">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
        <div className="player-who">
          {avatar
            ? <button type="button" className="player-face" aria-haspopup="dialog" aria-label={`Powiększ zdjęcie: ${name}`}
                onClick={(event) => setZoom(event.currentTarget)}><img src={avatar} alt="" referrerPolicy="no-referrer" /></button>
            : <span className="player-face" aria-hidden="true">{initials}</span>}
          <div className="player-name player-in" style={{ '--d': '120ms' }}>
            <h2 id="player-name">{name}</h2>
            <p>{guest
              ? `Gość${signup.added_by_nick ? ` · dodany przez: ${signup.added_by_nick}` : ''}`
              : since && `w grupie od: ${since}`}</p>
          </div>
        </div>
        {zoom && <PhotoZoom src={avatar} name={name} origin={zoom} onClosed={() => setZoom(null)} />}
        {guest
          ? <p className="player-empty player-in" style={{ '--d': '180ms' }}>Gość nie ma konta, więc nie zbieramy dla niego statystyk. Zaczną się liczyć po rejestracji.</p>
          : <Stats userId={signup.user_id} />}
      </section>
    </div>,
    document.body,
  );
}
