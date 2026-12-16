'use client';

import { useCallback, useEffect, useMemo, useRef, useState, createContext, useContext } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../components/Shell';
import { supabase } from '../lib/supabase';
import './training.css';
import CardBand from '../components/CardBand';
import { usePresence } from '../lib/usePresence';
import { pickForDay, weekdayKey, signupState } from '../lib/schedule';
import Countdown from '../components/Countdown';
import { IconCalendarX } from '../components/Icons';
import { useIndicator } from '../lib/useIndicator';
import SpotStack from '../components/SpotStack';
import PlayerModal from '../components/PlayerModal';

const WARSAW = 'Europe/Warsaw';

function dateParts(iso) {
  const d = new Date(iso);
  return {
    weekday: new Intl.DateTimeFormat('pl-PL', { timeZone: WARSAW, weekday: 'long' }).format(d),
    date: new Intl.DateTimeFormat('pl-PL', { timeZone: WARSAW, day: 'numeric', month: 'long' }).format(d),
    time: new Intl.DateTimeFormat('pl-PL', { timeZone: WARSAW, hour: '2-digit', minute: '2-digit' }).format(d),
    dayKey: new Intl.DateTimeFormat('en-CA', { timeZone: WARSAW, weekday: 'long' }).format(d),
  };
}

function formatTime(iso) {
  return new Intl.DateTimeFormat('pl-PL', {
    timeZone: WARSAW, hour: '2-digit', minute: '2-digit',
  }).format(new Date(iso));
}

function initials(value = '?') {
  return value.trim().split(/\s+/).slice(0, 2).map((part) => part[0] || '').join('').toUpperCase();
}

function shortWeekday(iso) {
  return new Intl.DateTimeFormat('pl-PL', { timeZone: WARSAW, weekday: 'short' })
    .format(new Date(iso)).replace('.', '');
}

// „zapisy od czwartku 24 grudnia, 00:00”
const WEEKDAY_GEN = { monday: 'poniedziałku', tuesday: 'wtorku', wednesday: 'środy', thursday: 'czwartku', friday: 'piątku', saturday: 'soboty', sunday: 'niedzieli' };
const shortDate = (iso) => new Intl.DateTimeFormat('pl-PL', { timeZone: WARSAW, day: '2-digit', month: '2-digit' }).format(new Date(iso));

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function endTime(iso, minutes = 90) {
  return formatTime(new Date(new Date(iso).getTime() + minutes * 60000).toISOString());
}

function plural(n, one, few, many) {
  if (n === 1) return one;
  const d = n % 10, t = n % 100;
  return d >= 2 && d <= 4 && (t < 12 || t > 14) ? few : many;
}

const RESERVE_LIMIT = 5;

// Funkcje sign_up / leave_session zwracają po polsku komunikaty z bazy
// (raise exception). Błędy sieci i nieoczekiwane odpowiedzi tłumaczymy tutaj.
function actionError(error) {
  const text = error?.message || '';
  if (/failed to fetch|network|load failed/i.test(text)) return 'Brak połączenia. Sprawdź internet i spróbuj ponownie.';
  if (/jwt|not authenticated|permission denied/i.test(text)) return 'Sesja wygasła. Zaloguj się ponownie.';
  if (/[ąćęłńóśźż]/i.test(text) || /^(Zapisy|Zaloguj|Nie |Brak|Jesteś|To konto|Wypisanie)/.test(text)) return text;
  return 'Coś poszło nie tak. Spróbuj ponownie.';
}

function TrainingBlock({ training, ended = false, opensAt = null, after = null, signups, currentUserId, onAction, onElapsed, busy, feedback }) {
  const main = signups.slice(0, training.max_spots);
  const reserve = signups.slice(training.max_spots);
  const mine = signups.find((signup) => signup.user_id === currentUserId);
  const parts = dateParts(training.starts_at);
  const now = new Date();
  const state = signupState(training, now);
  const open = state === 'open';
  const cancelled = training.status === 'cancelled';
  const full = main.length >= training.max_spots;
  const free = Math.max(0, training.max_spots - main.length);
  const notYet = state === 'soon';
  const start = `start ${shortWeekday(training.signup_opens_at)} ${formatTime(training.signup_opens_at)}`;
  const listsFull = signups.length >= training.max_spots + RESERVE_LIMIT;
  const canLeave = !!mine && new Date(training.signup_closes_at) > now;
  // Mój status na karcie: rezerwa jako jasny pas na dole (lista główna bez osobnej plakietki).
  const active = !!mine && !ended && !cancelled;
  const myReserve = active ? reserve.indexOf(mine) + 1 : 0;
  const leaveButton = (
    <button className={myReserve ? 'btn-leave-link' : 'btn-leave'} type="button" disabled={!canLeave || !!busy} aria-busy={busy === 'leave'} onClick={() => onAction(training.id, 'leave')}>
      <span>{busy === 'leave' ? 'wypisywanie…' : myReserve ? 'wypisz się' : 'opuść drużynę'}</span>
      {!myReserve && <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="10" cy="8" r="4" /><path d="M3 20a7 7 0 0 1 14 0M16 11h6" /></svg>}
    </button>
  );
  const lockedNote = !canLeave && <p className="leave-locked">Po {formatTime(training.signup_closes_at)} wypisze Cię już tylko administrator.</p>;
  const infoText = training.note || '';
  const statusLine = ended ? 'trening zakończony'
    : open ? `zapisy otwarte · ${start}`
    : notYet ? `zapisy wkrótce · ${start}`
    : 'zapisy zamknięte';
  // Kiedy ruszają kolejne zapisy: po zakończonym treningu z następnego terminu
  // (środa / czwartek 00:00), przed otwarciem z tego treningu.
  const countdownTo = ended ? opensAt : (notYet && !cancelled ? training.signup_opens_at : null);

  return (
    <div className={`training-block ${ended ? 'is-ended' : ''}`}>
      <article className={`training-card ${ended ? 'is-ended' : ''} ${cancelled ? 'is-cancelled' : ''} ${open ? 'is-open' : ''}`}>
        {cancelled && (
          <CardBand tone="off" label="Trening odwołany" icon={<IconCalendarX />}>
            <span className="num">{shortDate(training.starts_at)}</span> · <strong>Nie gramy</strong>{training.cancel_reason ? ` · ${training.cancel_reason}` : ''}
          </CardBand>
        )}
        {infoText && !cancelled && (
          <CardBand tone="note" label="Notatka od administratora" icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 10v4h4l9 5V5L7 10H3zM19 9a4 4 0 0 1 0 6M8 15l1 5h3l-1-4" /></svg>}>{infoText}</CardBand>
        )}
        <header className="training-head">
          <div className="training-head-text">
            <div className="training-topline">
              <span className="num">{parts.date} · {formatTime(training.starts_at)}–{endTime(training.starts_at, training.duration_min || 90)}</span>
            </div>
            {training.location && (
              <a className="training-place" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(training.location)}`} target="_blank" rel="noopener noreferrer" aria-label={`${training.location}: otwórz w Mapach Google`}>
                <span>{training.location}</span>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9" /></svg>
              </a>
            )}
            <div className="training-day">
              <h2>{parts.weekday}</h2>
            </div>
          </div>
          {ended && !cancelled && <span className="badge badge-ended">Zakończony</span>}
        </header>

        {!cancelled && (
          <div className="capacity">
            <div className="capacity-row">
              <div className="capacity-main">
                <strong key={main.length} className="capacity-number num">{main.length}/{training.max_spots}</strong>
                <span className="capacity-caption">{ended ? 'na liście' : full ? 'komplet' : 'zapisanych'}</span>
              </div>
              {!ended && <span className="badge num" role="status">
                {reserve.length
                  ? `+${reserve.length} na rezerwie`
                  : `${free} ${plural(free, 'wolne miejsce', 'wolne miejsca', 'wolnych miejsc')}`}
              </span>}
            </div>
            <SpotStack main={main} reserve={reserve} spots={training.max_spots} reserveLimit={RESERVE_LIMIT} currentUserId={currentUserId} ended={ended} />
            <div className="signup-meta">
              <span>{statusLine}</span>
              {!ended && <span className="num">zamknięcie {formatTime(training.signup_closes_at)}</span>}
            </div>
          </div>
        )}

        {cancelled ? (
          /* Odwołany: zamiast licznika następny termin tego dnia i odliczanie do jego zapisów. */
          <>
            <div className="cancel-next">
              {after ? (
                <>
                  <span className="capacity-caption">następny {dateParts(after.starts_at).weekday}</span>
                  <strong className="capacity-number num">{shortDate(after.starts_at)}</strong>
                  <span className="cancel-next-meta">zapisy od {WEEKDAY_GEN[weekdayKey(after.signup_opens_at)]} {dateParts(after.signup_opens_at).date}, {formatTime(after.signup_opens_at)}</span>
                </>
              ) : <span className="cancel-next-meta">Następny termin pojawi się wkrótce.</span>}
            </div>
            {mine && !ended && <p className="cancel-mine">Masz zapis na ten termin. Nie musisz nic robić.</p>}
            {after && (
              <div className="training-actions">
                <div className="btn s btn-join btn-countdown" role="timer" aria-live="off">
                  <span className="join-countdown">zapisy ruszają za <Countdown to={after.signup_opens_at} onDone={onElapsed} /></span>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M9 2h6" /></svg>
                </div>
              </div>
            )}
          </>
        ) : <div className={`training-actions ${myReserve ? 'reserve-band' : ''}`}>
          {countdownTo ? (
            <div className="btn s btn-join btn-countdown" role="timer" aria-live="off">
              <span className="join-countdown">zapisy ruszają za <Countdown to={countdownTo} onDone={onElapsed} /></span>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M9 2h6" /></svg>
            </div>
          ) : ended ? (
            <div className="btn s btn-join btn-countdown"><span>zapisy wkrótce</span></div>
          ) : myReserve ? (
            <>
              <div className="reserve-row">
                <span className="reserve-status num">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
                  Rezerwa · #{myReserve}
                </span>
                {leaveButton}
              </div>
              {lockedNote}
            </>
          ) : mine ? (
            lockedNote || leaveButton
          ) : (
            <button className="btn s btn-join" type="button" disabled={!open || listsFull || !!busy} aria-busy={busy === 'join'} onClick={() => onAction(training.id, 'join')}>
              <span>{busy === 'join' ? 'zapisywanie…' : listsFull ? 'brak miejsc' : full ? 'dołącz do rezerwy' : 'zapisz się'}</span>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="10" cy="8" r="4" /><path d="M3 20a7 7 0 0 1 14 0M19 8v6M16 11h6" /></svg>
            </button>
          )}
        </div>}
        {feedback && (
          <div className={`msg action-msg ${feedback.type === 'error' ? 'is-error' : ''} ${feedback.out ? 'is-out' : ''}`} role={feedback.type === 'error' ? 'alert' : 'status'}>
            {feedback.text}
          </div>
        )}
      </article>

      {cancelled ? (
        /* Odwołany: jedna lista wszystkich zapisanych, bez podziału na główną i rezerwę. */
        <section className="roster" aria-label={`Lista chętnych: ${parts.weekday}`}>
          <div className="roster-title">
            <h3>lista chętnych</h3>
            <span className="num">{signups.length} {plural(signups.length, 'osoba', 'osoby', 'osób')}</span>
          </div>
          {signups.length ? (
            <ul className="roster-list is-main" style={{ '--rows': Math.ceil(Math.max(training.max_spots, signups.length) / 2) }}>
              {signups.map((signup, index) => (
                <SignupRow key={signup.id} signup={signup} index={index} mine={signup.user_id === currentUserId} />
              ))}
            </ul>
          ) : <p className="empty-roster">Nikt się nie zapisał.</p>}
        </section>
      ) : <section className="roster" aria-label={`Lista główna: ${parts.weekday}`}>
        <div className="roster-title">
          <h3>lista główna</h3>
          <span className="num">{main.length} z {training.max_spots} miejsc</span>
        </div>
        {main.length ? (
          <ul className="roster-list is-main" style={{ '--rows': Math.ceil(training.max_spots / 2) }}>
            {main.map((signup, index) => (
              <SignupRow key={signup.id} signup={signup} index={index} mine={signup.user_id === currentUserId} />
            ))}
          </ul>
        ) : <p className="empty-roster">Jeszcze nikt się nie zapisał.</p>}
      </section>}

      {!cancelled && !!reserve.length && (
        <section className="roster" aria-label={`Lista rezerwowa: ${parts.weekday}`}>
          <div className="roster-title">
            <h3>lista rezerwowa</h3>
            <span className="num">{reserve.length} {plural(reserve.length, 'osoba', 'osoby', 'osób')}</span>
          </div>
          <ul className="roster-list" style={{ '--rows': Math.ceil(RESERVE_LIMIT / 2) }}>
            {reserve.map((signup, index) => (
              <SignupRow key={signup.id} signup={signup} index={index} mine={signup.user_id === currentUserId} reserve />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/* Otwieranie okna gracza z dowolnej listy bez przekazywania przez kolejne komponenty. */
const OpenPlayer = createContext(() => {});

/* Stan okna trzyma osobny komponent: dzieci (cała strona) są tym samym elementem,
   więc otwarcie i zamknięcie okna nie renderuje od nowa list z zapisami. */
function PlayerHost({ children }) {
  const [player, setPlayer] = useState(null);
  return (
    <OpenPlayer.Provider value={setPlayer}>
      {children}
      {player && <PlayerModal player={player} onClosed={() => setPlayer(null)} />}
    </OpenPlayer.Provider>
  );
}

function SignupRow({ signup, index, mine, reserve = false }) {
  const name = signup.guest_name || signup.profile?.nick || (signup.user_id ? 'Użytkownik' : 'Gość');
  const openPlayer = useContext(OpenPlayer);
  return (
    <li className={`signup-row ${mine ? 'is-mine' : ''} ${signup.guest_name ? 'is-guest' : ''}`} style={{ '--i': reserve ? index + 12 : index }}>
      {reserve
        ? <span className="reserve-badge num">#{index + 1}</span>
        : <span className="signup-number num">{index + 1}</span>}
      <span className={`signup-avatar ${signup.profile?.avatar_url ? 'has-img' : ''}`} aria-hidden="true">{signup.profile?.avatar_url ? <img src={signup.profile.avatar_url} alt="" width="32" height="32" loading="lazy" referrerPolicy="no-referrer" /> : initials(name)}</span>
      <span className="signup-body">
        <span className="signup-line">
          <span className="signup-name">{name}{mine ? ' (Ty)' : ''}</span>
          {signup.guest_name && <span className="guest-pill">Gość</span>}
        </span>
        {reserve && <span className="signup-time num">{cap(shortWeekday(signup.signed_at))}, {new Intl.DateTimeFormat('pl-PL', { timeZone: WARSAW, hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(signup.signed_at))}</span>}
      </span>
      <svg className="signup-go" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
      <button type="button" className="signup-hit" aria-haspopup="dialog" aria-label={`Pokaż gracza: ${name}`}
        onClick={(event) => openPlayer({ signup, name, initials: initials(name), origin: event.currentTarget })} />
    </li>
  );
}

export default function Home() {
  const { session, profile } = useAuth();
  const router = useRouter();
  const [sessions, setSessions] = useState([]);
  const [signupsBySession, setSignupsBySession] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedDay, setSelectedDay] = useState('monday');
  const [dayChosen, setDayChosen] = useState(false);
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState({});
  const [feedback, setFeedback] = useState({});
  const [leaving, setLeaving] = useState(null);
  const feedbackTimers = useRef({});
  const loadSeq = useRef(0);          // numer ostatniego żądania: starsza odpowiedź nie nadpisuje nowszej
  const lastPlace = useRef({});       // gdzie byłem na liście: 'main' | 'reserve' (do komunikatu o awansie)
  const idle = useRef(true);          // false, gdy trwa akcja lub otwarte jest potwierdzenie
  const dayRef = useIndicator(`${selectedDay}|${session ? 1 : 0}`);
  const [leavingShown, leavingClosing] = usePresence(leaving);

  useEffect(() => {
    if (session === null) router.replace('/login');
  }, [session, router]);

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!session) return;
    const seq = ++loadSeq.current;
    if (!silent) setLoading(true);
    setError('');
    // Od tygodnia wstecz: zakończony trening zostaje w widoku do otwarcia kolejnych zapisów.
    const sinceIso = new Date(Date.now() - 8 * 864e5).toISOString();
    const { data: sessionRows, error: sessionError } = await supabase
      .from('sessions')
      .select('id, starts_at, signup_opens_at, signup_closes_at, max_spots, status, note, location, cancel_reason, cost, duration_min')
      .gte('starts_at', sinceIso)
      .order('starts_at', { ascending: true })
      .limit(16);

    if (seq !== loadSeq.current) return;
    if (sessionError) {
      setError(sessionError.message);
      setLoading(false);
      return;
    }

    const ids = (sessionRows || []).map((row) => row.id);
    if (!ids.length) {
      setSessions([]);
      setSignupsBySession({});
      setLoading(false);
      return;
    }

    const { data: signupRows, error: signupError } = await supabase
      .from('signups')
      .select('id, session_id, user_id, guest_name, added_by_nick, signed_at, left_at')
      .in('session_id', ids)
      .is('left_at', null)
      .order('signed_at', { ascending: true });

    if (seq !== loadSeq.current) return;
    if (signupError) {
      setError(signupError.message);
      setLoading(false);
      return;
    }

    const userIds = [...new Set((signupRows || []).map((row) => row.user_id).filter(Boolean))];
    let profilesById = {};
    if (userIds.length) {
      const { data: people } = await supabase.from('profiles').select('id, nick, avatar_url, created_at').in('id', userIds);
      profilesById = Object.fromEntries((people || []).map((person) => [person.id, person]));
    }

    const grouped = {};
    for (const row of signupRows || []) {
      const enriched = { ...row, profile: profilesById[row.user_id] || null };
      (grouped[row.session_id] ||= []).push(enriched);
    }

    if (seq !== loadSeq.current) return;
    // Awans z rezerwy na listę główną: trwały komunikat na karcie (kanał, którego nie zastąpi mail).
    const promoted = {};
    for (const item of sessionRows || []) {
      const idx = (grouped[item.id] || []).findIndex((row) => row.user_id === session.user.id);
      const place = idx < 0 ? null : idx < item.max_spots ? 'main' : 'reserve';
      if (lastPlace.current[item.id] === 'reserve' && place === 'main') promoted[item.id] = true;
      lastPlace.current[item.id] = place;
    }
    setSessions(sessionRows || []);
    setSignupsBySession(grouped);
    setLoading(false);
    const ids2 = Object.keys(promoted);
    if (ids2.length) {
      setFeedback((prev) => {
        const next = { ...prev };
        for (const id of ids2) next[id] = { type: 'ok', text: 'Awansowałeś na listę główną. Szykuj się na grę.', promoted: true };
        return next;
      });
    }
  }, [session]);

  useEffect(() => { load(); }, [load]);
  idle.current = !leaving && !Object.values(busy).some(Boolean);
  // Ciche odświeżanie (tylko odczyt): po powrocie na kartę, po odzyskaniu sieci i co 45 s,
  // gdy karta jest widoczna. Pomijamy je w trakcie akcji gracza lub potwierdzenia wypisu.
  useEffect(() => {
    if (!session) return undefined;
    const refresh = () => {
      if (document.visibilityState === 'visible' && idle.current) load({ silent: true });
    };
    const timer = setInterval(refresh, 45000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    window.addEventListener('online', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('online', refresh);
    };
  }, [session, load]);
  // Co minutę sprawdzamy, czy któryś trening się nie zakończył (21:30).
  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 60000);
    return () => clearInterval(timer);
  }, []);

  // Zapis / wypis przez funkcje SQL (ADR 0008). Termin 30 min, limit rezerwy
  // i blokady pilnuje baza; po akcji odświeżamy listę bez migania ekranu.
  // Potwierdzenie zapisu/wypisu znika samo po kilku sekundach (z wygaszeniem);
  // komunikat o błędzie zostaje do następnej akcji.
  const clearFeedbackTimers = (sessionId) => {
    (feedbackTimers.current[sessionId] || []).forEach(clearTimeout);
    delete feedbackTimers.current[sessionId];
  };
  useEffect(() => () => Object.values(feedbackTimers.current).flat().forEach(clearTimeout), []);

  const act = useCallback(async (sessionId, kind) => {
    clearFeedbackTimers(sessionId);
    setBusy((prev) => ({ ...prev, [sessionId]: kind }));
    setFeedback((prev) => ({ ...prev, [sessionId]: null }));
    const fn = kind === 'join' ? 'sign_up' : 'leave_session';
    const { data, error: rpcError } = await supabase.rpc(fn, { p_session: sessionId });
    let next;
    if (rpcError) {
      next = { type: 'error', text: actionError(rpcError) };
    } else if (kind === 'join') {
      next = { type: 'ok', text: data?.reserve
        ? `Jesteś na liście rezerwowej (#${data.position - (sessions.find((s) => s.id === sessionId)?.max_spots || 0)}). Awansujesz automatycznie, gdy zwolni się miejsce.`
        : 'Zapisano na listę główną.' };
    } else {
      next = { type: 'ok', text: data?.was_main
        ? 'Wypisano. Twoje miejsce przejmuje pierwsza osoba z rezerwy.'
        : 'Wypisano z listy rezerwowej.' };
    }
    await load({ silent: true });
    setFeedback((prev) => ({ ...prev, [sessionId]: next }));
    setBusy((prev) => ({ ...prev, [sessionId]: null }));
    if (next.type === 'ok') {
      feedbackTimers.current[sessionId] = [
        setTimeout(() => setFeedback((prev) => (prev[sessionId] === next ? { ...prev, [sessionId]: { ...next, out: true } } : prev)), 5000),
        setTimeout(() => {
          setFeedback((prev) => (prev[sessionId]?.text === next.text && prev[sessionId]?.out ? { ...prev, [sessionId]: null } : prev));
          delete feedbackTimers.current[sessionId];
        }, 5200),
      ];
    }
  }, [load, sessions]);

  const days = useMemo(() => {
    const grouped = { monday: [], tuesday: [], other: [] };
    for (const item of sessions) {
      const weekday = weekdayKey(item.starts_at);
      if (weekday === 'monday') grouped.monday.push(item);
      else if (weekday === 'tuesday') grouped.tuesday.push(item);
      else if (new Date(item.starts_at) > new Date()) grouped.other.push(item);
    }
    // Jak w Stitch: jeden poniedziałek i jeden wtorek. Zakończony (albo odwołany) trening zostaje
    // (wygaszony, z odliczaniem) do otwarcia zapisów na następny termin tego dnia; odwołany
    // następny termin pokazujemy od razu (pickForDay w lib/schedule.js).
    const now = new Date();
    const mon = pickForDay(grouped.monday, now);
    const tue = pickForDay(grouped.tuesday, now);
    return { monday: mon ? [mon] : [], tuesday: tue ? [tue] : [], other: grouped.other };
    // tick: przeliczamy po upływie odliczania (load) lub co minutę
  }, [sessions, tick]); // eslint-disable-line react-hooks/exhaustive-deps

  // Domyślny dzień: po zakończonym poniedziałku pokazujemy wtorek (jeśli jeszcze się nie odbył).
  useEffect(() => {
    if (dayChosen || loading) return;
    const monEnded = days.monday[0]?.ended;
    const tueEnded = days.tuesday[0]?.ended;
    setSelectedDay(monEnded && days.tuesday[0] && !tueEnded ? 'tuesday' : 'monday');
  }, [days, dayChosen, loading]);

  const visibleSessions = selectedDay === 'monday' ? days.monday : days.tuesday;
  const countFor = ({ item }) => (signupsBySession[item.id] || []).slice(0, item.max_spots).length;

  if (session === undefined || !session) return null;

  const tally = (items) => {
    const taken = items.reduce((sum, item) => sum + countFor(item), 0);
    const spots = items.reduce((sum, { item }) => sum + (item.max_spots || 0), 0);
    return spots ? `${taken}/${spots}` : '—';
  };

  const block = ({ item, ended, opensAt, after }) => (
    <TrainingBlock key={item.id} training={item} ended={ended} opensAt={opensAt} after={after} onElapsed={() => load({ silent: true })} signups={signupsBySession[item.id] || []} currentUserId={session.user.id} onAction={(id, kind) => (kind === 'leave' ? setLeaving(id) : act(id, kind))} busy={busy[item.id]} feedback={feedback[item.id]} />
  );

  const emptyDay = (label) => (
    <div className="empty-day">
      <h2>{label}</h2>
      <p>Brak zaplanowanego treningu. Termin pojawi się tutaj automatycznie.</p>
      {days.other.length > 0 && <p className="sm">W bazie są też terminy w inne dni tygodnia.</p>}
    </div>
  );

  return (
    <PlayerHost>
    <section className="training-page" aria-label={`Treningi${profile?.nick ? ` — ${profile.nick}` : ''}`}>
      <div className="training-toolbar">
        <div ref={dayRef} className="day-switcher" role="tablist" aria-label="Wybierz dzień treningu">
          <span className="ind" aria-hidden="true" />
          {[['monday', 'Poniedziałek'], ['tuesday', 'Wtorek']].map(([key, label]) => (
            <button key={key} type="button" role="tab" aria-selected={selectedDay === key} className={selectedDay === key ? 'active' : ''} onClick={() => { setDayChosen(true); setSelectedDay(key); }}>
              <span>{label}</span>
              {days[key][0]?.item.status === 'cancelled'
                ? <span className="day-off">odwołany</span>
                : <span className="day-count num">{tally(days[key])}</span>}
            </button>
          ))}
        </div>
        <button className="refresh-button" type="button" onClick={() => load()} disabled={loading} aria-busy={loading} aria-label="Odśwież listę treningów" title="Odśwież">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" /></svg>
        </button>
      </div>

      {error && <div className="msg" role="alert">Nie udało się pobrać treningów: {error}</div>}
      {loading ? <div className="training-loading">Ładowanie treningów…</div> : (
        <>
          <div key={selectedDay} className={`mobile-training-grid ${dayChosen ? 'day-in' : ''}`} style={{ '--dx': selectedDay === 'monday' ? '-1' : '1' }}>
            {visibleSessions.map(block)}
            {!visibleSessions.length && emptyDay(selectedDay === 'monday' ? 'poniedziałek' : 'wtorek')}
          </div>
          <div className="desktop-training-grid">
            {[['poniedziałek', days.monday], ['wtorek', days.tuesday]].map(([label, items]) => (
              <section className="desktop-day-column" key={label} aria-label={`Trening: ${label}`}>
                {items.length ? items.map(block) : emptyDay(label)}
              </section>
            ))}
          </div>
        </>
      )}

      {leavingShown && (() => {
        const target = sessions.find((item) => item.id === leavingShown);
        // Lista główna „opuszcza drużynę”, rezerwa po prostu się wypisuje.
        const place = (signupsBySession[leavingShown] || []).findIndex((row) => row.user_id === session.user.id);
        const fromMain = !!target && place >= 0 && place < target.max_spots;
        const mins = target ? Math.max(0, Math.round((new Date(target.starts_at) - new Date()) / 60000)) : 0;
        const d = Math.floor(mins / 1440), h = Math.floor((mins % 1440) / 60), m = mins % 60;
        const left = d > 0 ? `${d} ${plural(d, 'dzień', 'dni', 'dni')} i ${h} ${plural(h, 'godzina', 'godziny', 'godzin')}`
          : h > 0 ? `${h} ${plural(h, 'godzina', 'godziny', 'godzin')} i ${m} min` : `${m} min`;
        return (
          <div className={`modal-backdrop ${leavingClosing ? 'is-closing' : ''}`} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setLeaving(null); }}>
            <section className="info-modal" role="dialog" aria-modal="true" aria-labelledby="leave-title">
              <h2 id="leave-title">{fromMain ? 'Na pewno opuszczasz drużynę?' : 'Na pewno chcesz się wypisać?'}</h2>
              <p className="modal-note">Do treningu zostało {left}. Twoje miejsce trafi automatycznie do pierwszej osoby z rezerwy.</p>
              <button className="btn g" type="button" onClick={() => { const id = leaving; setLeaving(null); act(id, 'leave'); }}>{fromMain ? 'tak, opuszczam' : 'tak, wypisz mnie'}</button>
              <button className="btn t" type="button" onClick={() => setLeaving(null)}>{fromMain ? 'zostaję w drużynie' : 'zostaję na liście'}</button>
            </section>
          </div>
        );
      })()}
    </section>
    </PlayerHost>
  );
}
