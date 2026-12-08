'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { supabase } from '../lib/supabase';
import { WARSAW, money, recentWeeks } from '../lib/schedule';
import { playerStats, plural, useMyTrainings } from '../lib/trainings';

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const wide = () => window.matchMedia('(min-width: 900px)').matches;
const hidden = () => (wide() ? { transform: 'translateY(16px) scale(.96)', opacity: 0 } : { transform: 'translateY(100%)', opacity: 1 });
const SHOWN = { transform: 'none', opacity: 1 };
const shortDate = (key) => new Intl.DateTimeFormat('pl-PL', { timeZone: 'UTC', day: 'numeric', month: '2-digit' }).format(new Date(`${key}T00:00:00Z`));

/* Awatar „przelatuje” między wierszem listy a oknem: leci kopia, oryginał czeka ukryty. */
function fly(face, from, to, ms, easing) {
  const copy = face.cloneNode(true);
  copy.classList.add('is-flying');
  Object.assign(copy.style, { visibility: 'visible', left: `${to.left}px`, top: `${to.top}px` });
  face.closest('.player-layer').appendChild(copy);
  const size = face.offsetWidth; // kopia ma rozmiar awatara w oknie, skala liczona względem niego
  copy.style.width = copy.style.height = `${size}px`;
  const start = `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / size})`;
  const end = `scale(${to.width / size})`;
  const animation = copy.animate([{ transform: start }, { transform: end }], { duration: ms, easing, fill: 'both' });
  return { copy, animation };
}

function CountUp({ value }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (still()) { setShown(value); return undefined; }
    let frame;
    const start = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - start) / 500);
      setShown(Math.round(value * (1 - (1 - k) ** 3)));
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    const done = setTimeout(() => setShown(value), 700); // karta w tle nie dostaje klatek
    return () => { cancelAnimationFrame(frame); clearTimeout(done); };
  }, [value]);
  return shown;
}

function Stats({ userId }) {
  const data = useMyTrainings(userId);
  const { ready, played, spent, streak } = playerStats(data);
  const weeks = recentWeeks(data.calendar, data.items || []);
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
            <span key={`${week.key}-${day}-${ready}`} style={{ gridColumn: i + 2, gridRow: day + 1, '--d': `${240 + i * 45}ms` }}
              className={`player-cell ${ready && week.before ? 'is-before' : ''} ${on ? 'is-played' : ''} ${on && week.streak ? 'is-streak' : ''}`} />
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
  const [since, setSince] = useState('');
  const layer = useRef(null);
  const closing = useRef(false);

  useEffect(() => {
    if (guest) return;
    supabase.from('profiles').select('created_at').eq('id', signup.user_id).maybeSingle().then(({ data }) => {
      if (data?.created_at) setSince(new Intl.DateTimeFormat('pl-PL', { timeZone: WARSAW, month: 'long', year: 'numeric' }).format(new Date(data.created_at)));
    });
  }, [guest, signup.user_id]);

  const parts = () => {
    const root = layer.current;
    return {
      scrim: root.querySelector('.player-scrim'),
      win: root.querySelector('.player-win'),
      face: root.querySelector('.player-face'),
      source: origin.parentElement?.querySelector('.signup-avatar'),
    };
  };

  useLayoutEffect(() => {
    const { scrim, win, face, source } = parts();
    const page = document.querySelector('.wrap');
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = 'hidden';
    if (page) page.inert = true;

    const running = [];
    let flying;
    if (!still()) {
      const to = face.getBoundingClientRect(); // pomiar przed animacją okna
      if (source) {
        face.style.visibility = 'hidden';
        const spring = getComputedStyle(root).getPropertyValue('--spring').trim();
        flying = fly(face, source.getBoundingClientRect(), to, 520, spring);
        flying.animation.onfinish = () => { flying.copy.remove(); face.style.visibility = ''; };
      }
      running.push(scrim.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' }));
      running.push(win.animate([hidden(), SHOWN], { duration: 360, easing: 'cubic-bezier(.2,0,0,1)' }));
    }
    win.focus({ preventScroll: true });

    return () => {
      running.forEach((a) => a.cancel());
      flying?.copy.remove();
      face.style.visibility = '';
      root.style.overflow = overflow;
      if (page) page.inert = false;
      if (origin.isConnected) origin.focus({ preventScroll: true });
    };
  }, [origin]);

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    if (still()) return onClosed();
    const { scrim, win, face, source } = parts();
    if (source?.isConnected) {
      const flying = fly(face, face.getBoundingClientRect(), source.getBoundingClientRect(), 260, 'cubic-bezier(.4,0,.2,1)');
      face.style.visibility = 'hidden';
      flying.animation.onfinish = () => flying.copy.remove();
    }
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
          <span className="player-face" aria-hidden="true">{avatar ? <img src={avatar} alt="" referrerPolicy="no-referrer" /> : initials}</span>
          <div className="player-name player-in" style={{ '--d': '120ms' }}>
            <h2 id="player-name">{name}</h2>
            <p>{guest
              ? `Gość${signup.added_by_nick ? ` · dodany przez: ${signup.added_by_nick}` : ''}`
              : since && `w grupie od: ${since}`}</p>
          </div>
        </div>
        {guest
          ? <p className="player-empty player-in" style={{ '--d': '180ms' }}>Gość nie ma konta, więc nie zbieramy dla niego statystyk. Zaczną się liczyć po rejestracji.</p>
          : <Stats userId={signup.user_id} />}
      </section>
    </div>,
    document.body,
  );
}
