'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../components/Shell';
import { supabase } from '../lib/supabase';
import './training.css';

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

function isOpen(session, now) {
  return session.status === 'open'
    && new Date(session.signup_opens_at) <= now
    && new Date(session.signup_closes_at) > now;
}

function TrainingCard({ training, signups, currentUserId, onInfo }) {
  const main = signups.slice(0, training.max_spots);
  const reserve = signups.slice(training.max_spots);
  const mine = signups.find((signup) => signup.user_id === currentUserId);
  const parts = dateParts(training.starts_at);
  const now = new Date();
  const open = isOpen(training, now);
  const cancelled = training.status === 'cancelled';
  const full = main.length >= training.max_spots;
  const percent = training.max_spots > 0
    ? Math.min(100, Math.round((main.length / training.max_spots) * 100))
    : 0;

  return (
    <article className="training-card">
      <div className="training-topline">
        <span className={`status-dot ${cancelled ? 'is-cancelled' : open ? 'is-open' : ''}`} />
        <span>{parts.weekday}, {parts.date}</span>
        <span className="training-hours">{formatTime(training.starts_at)}–{formatTime(new Date(new Date(training.starts_at).getTime() + 90 * 60000).toISOString())}</span>
        <button className="info-button" type="button" onClick={() => onInfo(training)} aria-label="Informacje o treningu">i</button>
      </div>

      <div className="training-heading">
        <h2>{parts.weekday}</h2>
        <span className={`status-pill ${cancelled ? 'status-cancelled' : open ? 'status-open' : ''}`}>
          {cancelled ? 'Odwołany' : open ? 'Zapisy otwarte' : training.status === 'closed' ? 'Zapisy zamknięte' : 'Poza oknem zapisów'}
        </span>
      </div>

      {cancelled ? (
        <div className="training-cancelled">
          Trening został odwołany.
          {training.cancel_reason && <p>{training.cancel_reason}</p>}
        </div>
      ) : (
        <>
          <div className="capacity-row">
            <div>
              <strong className="capacity-number">{main.length}<span>/{training.max_spots}</span></strong>
              <span className="capacity-caption">{full ? 'komplet' : 'zapisanych'}</span>
            </div>
            <span className="queue-count">
              {reserve.length ? `+${reserve.length} na rezerwie` : `${Math.max(0, training.max_spots - main.length)} wolnych miejsc`}
            </span>
          </div>
          <div className="progress-track" role="progressbar" aria-valuenow={percent} aria-valuemin="0" aria-valuemax="100">
            <span style={{ width: `${percent}%` }} />
          </div>
          <div className="signup-meta">
            <span>{open ? 'Zapisy otwarte' : 'Zapisy poza oknem'}</span>
            <span>Zamknięcie {formatTime(training.signup_closes_at)}</span>
          </div>
        </>
      )}

      <div className="roster-section">
        <div className="roster-title"><span>Lista główna</span><span>{main.length}</span></div>
        {main.length ? main.map((signup, index) => (
          <SignupRow key={signup.id} signup={signup} index={index} mine={signup.user_id === currentUserId} />
        )) : <p className="empty-roster">Jeszcze nikt się nie zapisał.</p>}
      </div>

      {!!reserve.length && (
        <div className="roster-section reserve-section">
          <div className="roster-title"><span>Lista rezerwowa</span><span>{reserve.length}</span></div>
          {reserve.map((signup, index) => (
            <SignupRow key={signup.id} signup={signup} index={index} mine={signup.user_id === currentUserId} reserve />
          ))}
        </div>
      )}

      <div className="training-actions">
        {mine ? (
          <>
            <span className="saved-label">✓ Zapisany{reserve.includes(mine) ? ' · rezerwa' : ''}</span>
            <button className="btn g" type="button" disabled title="Podłączenie wypisywania wymaga potwierdzenia sygnatury funkcji SQL">Wypisz się</button>
          </>
        ) : (
          <button className="btn s" type="button" disabled={!open || cancelled} title="Podłączenie zapisów wymaga potwierdzenia sygnatury funkcji SQL">
            {full ? 'Dołącz do rezerwy' : 'Zapisz się'}
          </button>
        )}
      </div>
    </article>
  );
}

function SignupRow({ signup, index, mine, reserve = false }) {
  const name = signup.guest_name || signup.profile?.nick || (signup.user_id ? 'Użytkownik' : 'Gość');
  return (
    <div className={`signup-row ${mine ? 'is-mine' : ''}`}>
      <span className="signup-number">{reserve ? `R${index + 1}` : `#${index + 1}`}</span>
      <span className="signup-avatar">{initials(name)}</span>
      <span className="signup-name">{name}{mine ? ' (Ty)' : ''}</span>
      {signup.guest_name && (
        <span className="guest-wrap">
          <span className="guest-pill">Gość</span>
          {signup.added_by_nick && <span className="guest-tooltip">Dodany przez: {signup.added_by_nick}</span>}
        </span>
      )}
    </div>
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
  const [infoSession, setInfoSession] = useState(null);

  useEffect(() => {
    if (session === null) router.replace('/login');
  }, [session, router]);

  const load = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    setError('');
    const nowIso = new Date().toISOString();
    const { data: sessionRows, error: sessionError } = await supabase
      .from('sessions')
      .select('id, starts_at, signup_opens_at, signup_closes_at, max_spots, status, note, cancel_reason, cost')
      .gte('starts_at', nowIso)
      .order('starts_at', { ascending: true })
      .limit(12);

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

    if (signupError) {
      setError(signupError.message);
      setLoading(false);
      return;
    }

    const userIds = [...new Set((signupRows || []).map((row) => row.user_id).filter(Boolean))];
    let profilesById = {};
    if (userIds.length) {
      const { data: people } = await supabase.from('profiles').select('id, nick').in('id', userIds);
      profilesById = Object.fromEntries((people || []).map((person) => [person.id, person]));
    }

    const grouped = {};
    for (const row of signupRows || []) {
      const enriched = { ...row, profile: profilesById[row.user_id] || null };
      (grouped[row.session_id] ||= []).push(enriched);
    }

    setSessions(sessionRows || []);
    setSignupsBySession(grouped);
    setLoading(false);
  }, [session]);

  useEffect(() => { load(); }, [load]);

  const days = useMemo(() => {
    const grouped = { monday: [], tuesday: [], other: [] };
    for (const item of sessions) {
      const weekday = new Date(item.starts_at).toLocaleDateString('en-US', { timeZone: WARSAW, weekday: 'long' }).toLowerCase();
      if (weekday === 'monday') grouped.monday.push(item);
      else if (weekday === 'tuesday') grouped.tuesday.push(item);
      else grouped.other.push(item);
    }
    return grouped;
  }, [sessions]);

  const visibleSessions = selectedDay === 'monday' ? days.monday : days.tuesday;
  const countFor = (item) => (signupsBySession[item.id] || []).slice(0, item.max_spots).length;

  if (session === undefined || !session) return null;

  return (
    <section className="training-page">
      <div className="page-intro">
        <div>
          <p className="eyebrow">SIATKA EKIPA</p>
          <h1>Gramy razem.</h1>
          <p className="intro-copy">Cześć, {profile?.nick || 'zawodniku'}. Wybierz swój trening.</p>
        </div>
        <button className="refresh-button" type="button" onClick={load} disabled={loading}>↻ Odśwież</button>
      </div>

      <div className="day-switcher" role="tablist" aria-label="Wybierz dzień treningu">
        <button type="button" role="tab" aria-selected={selectedDay === 'monday'} className={selectedDay === 'monday' ? 'active' : ''} onClick={() => setSelectedDay('monday')}>
          <span>Poniedziałek</span><strong>{days.monday.reduce((sum, item) => sum + countFor(item), 0)}</strong>
        </button>
        <button type="button" role="tab" aria-selected={selectedDay === 'tuesday'} className={selectedDay === 'tuesday' ? 'active' : ''} onClick={() => setSelectedDay('tuesday')}>
          <span>Wtorek</span><strong>{days.tuesday.reduce((sum, item) => sum + countFor(item), 0)}</strong>
        </button>
      </div>

      {error && <div className="msg" role="alert">Nie udało się pobrać treningów: {error}</div>}
      {loading ? <div className="training-loading">Ładowanie treningów…</div> : (
        <>
          <div className="training-grid mobile-training-grid">
            {visibleSessions.map((item) => (
              <TrainingCard key={item.id} training={item} signups={signupsBySession[item.id] || []} currentUserId={session.user.id} onInfo={setInfoSession} />
            ))}
            {!visibleSessions.length && (
              <div className="empty-day">
                <span className="empty-mark">SIATA</span>
                <h2>Brak zaplanowanego treningu</h2>
                <p>Terminy na ten dzień pojawią się tutaj automatycznie.</p>
                {days.other.length > 0 && <p className="tv sm">W bazie są też terminy w inne dni tygodnia.</p>}
              </div>
            )}
          </div>
          <div className="training-grid desktop-training-grid">
            {[
              ['Poniedziałek', days.monday],
              ['Wtorek', days.tuesday],
            ].map(([label, items]) => (
              <section className="desktop-day-column" key={label}>
                <h2 className="desktop-day-title">{label}</h2>
                {items.length ? items.map((item) => (
                  <TrainingCard key={item.id} training={item} signups={signupsBySession[item.id] || []} currentUserId={session.user.id} onInfo={setInfoSession} />
                )) : <div className="empty-day"><h2>Brak terminu</h2><p>Termin pojawi się tutaj automatycznie.</p></div>}
              </section>
            ))}
          </div>
        </>
      )}

      {infoSession && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setInfoSession(null); }}>
          <section className="info-modal" role="dialog" aria-modal="true" aria-labelledby="info-title">
            <button className="modal-close" type="button" onClick={() => setInfoSession(null)} aria-label="Zamknij">×</button>
            <p className="eyebrow">SZCZEGÓŁY TRENINGU</p>
            <h2 id="info-title">{dateParts(infoSession.starts_at).weekday}</h2>
            <p>{dateParts(infoSession.starts_at).date} · {formatTime(infoSession.starts_at)}–{formatTime(new Date(new Date(infoSession.starts_at).getTime() + 90 * 60000).toISOString())}</p>
            <div className="modal-note">{infoSession.cancel_reason || infoSession.note || 'Brak dodatkowych informacji od administratora.'}</div>
            <button className="btn s" type="button" onClick={() => setInfoSession(null)}>Zamknij</button>
          </section>
        </div>
      )}
    </section>
  );
}
