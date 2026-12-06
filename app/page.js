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

function shortWeekday(iso) {
  return new Intl.DateTimeFormat('pl-PL', { timeZone: WARSAW, weekday: 'short' })
    .format(new Date(iso)).replace('.', '');
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function endTime(iso) {
  return formatTime(new Date(new Date(iso).getTime() + 90 * 60000).toISOString());
}

function plural(n, one, few, many) {
  if (n === 1) return one;
  const d = n % 10, t = n % 100;
  return d >= 2 && d <= 4 && (t < 12 || t > 14) ? few : many;
}

function InfoIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" /><path d="M12 11v5.5M12 7.6v.1" />
    </svg>
  );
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

function TrainingBlock({ training, signups, currentUserId, onInfo, onAction, busy, feedback }) {
  const main = signups.slice(0, training.max_spots);
  const reserve = signups.slice(training.max_spots);
  const mine = signups.find((signup) => signup.user_id === currentUserId);
  const parts = dateParts(training.starts_at);
  const now = new Date();
  const open = isOpen(training, now);
  const cancelled = training.status === 'cancelled';
  const full = main.length >= training.max_spots;
  const free = Math.max(0, training.max_spots - main.length);
  const percent = training.max_spots > 0
    ? Math.min(100, Math.round((main.length / training.max_spots) * 100))
    : 0;
  const notYet = training.status === 'open' && new Date(training.signup_opens_at) > now;
  const start = `start ${shortWeekday(training.signup_opens_at)} ${formatTime(training.signup_opens_at)}`;
  const listsFull = signups.length >= training.max_spots + RESERVE_LIMIT;
  const canLeave = !!mine && new Date(training.signup_closes_at) > now;
  const infoText = training.note || '';
  const statusLine = open ? `zapisy otwarte · ${start}`
    : notYet ? `zapisy wkrótce · ${start}`
    : 'zapisy zamknięte';

  return (
    <div className="training-block">
      <article className="training-card">
        <header className="training-head">
          <div className="training-head-text">
            <div className="training-topline">
              <span className={`status-dot ${cancelled ? 'is-cancelled' : open ? 'is-open' : ''}`} aria-hidden="true" />
              <span className="num">{parts.date} · {formatTime(training.starts_at)}–{endTime(training.starts_at)}</span>
            </div>
            {training.location && <span className="training-place">{training.location}</span>}
            <h2>{parts.weekday}</h2>
          </div>
        </header>

        {infoText && (
          <button className="info-strip" type="button" onClick={() => onInfo(training)} aria-label={`Informacja o treningu: ${infoText}`}>
            <span className="info-tag">INFO</span>
            <span className="info-sep" aria-hidden="true" />
            <span className="info-text">{infoText}</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </button>
        )}

        {cancelled ? (
          <div className="training-cancelled">
            <span className="badge badge-strong">ODWOŁANY</span>
            {training.cancel_reason && <p>{training.cancel_reason}</p>}
          </div>
        ) : (
          <div className="capacity">
            <div className="capacity-row">
              <div className="capacity-main">
                <strong className="capacity-number num">{main.length}/{training.max_spots}</strong>
                <span className="capacity-caption">{full ? 'komplet' : 'zapisanych'}</span>
              </div>
              <span className="badge num" role="status">
                {reserve.length
                  ? `+${reserve.length} na rezerwie`
                  : `${free} ${plural(free, 'wolne miejsce', 'wolne miejsca', 'wolnych miejsc')}`}
              </span>
            </div>
            <div className="progress-track" role="progressbar" aria-valuenow={percent} aria-valuemin="0" aria-valuemax="100" aria-label="Zapełnienie listy głównej">
              <span className={full ? 'is-full' : ''} style={{ width: `${percent}%` }} />
            </div>
            <div className="signup-meta">
              <span>{statusLine}</span>
              <span className="num">zamknięcie {formatTime(training.signup_closes_at)}</span>
            </div>
          </div>
        )}

        <div className={`training-actions ${mine ? '' : 'is-cta'}`}>
          {mine ? (
            <>
              <span className="saved-badge">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="m8.5 12.2 2.4 2.4 4.6-4.9" /></svg>
                Zapisany{reserve.includes(mine) ? ' · rezerwa' : ''}
              </span>
              <button className="btn g btn-leave" type="button" disabled={!canLeave || !!busy} aria-busy={busy === 'leave'} onClick={() => onAction(training.id, 'leave')} title={canLeave ? undefined : 'Wypisanie jest już niemożliwe. Skontaktuj się z administratorem.'}>
                <span>{busy === 'leave' ? 'wypisywanie…' : 'wypisz się'}</span>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="10" cy="8" r="4" /><path d="M3 20a7 7 0 0 1 14 0M16 11h6" /></svg>
              </button>
            </>
          ) : (
            <button className="btn s btn-join" type="button" disabled={!open || cancelled || listsFull || !!busy} aria-busy={busy === 'join'} onClick={() => onAction(training.id, 'join')}>
              <span>{busy === 'join' ? 'zapisywanie…' : listsFull ? 'brak miejsc' : full ? 'dołącz do rezerwy' : 'zapisz się'}</span>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="10" cy="8" r="4" /><path d="M3 20a7 7 0 0 1 14 0M19 8v6M16 11h6" /></svg>
            </button>
          )}
        </div>
        {feedback && (
          <div className={`msg action-msg ${feedback.type === 'error' ? 'is-error' : ''}`} role={feedback.type === 'error' ? 'alert' : 'status'}>
            {feedback.text}
          </div>
        )}
      </article>

      <section className="roster" aria-label={`Lista główna: ${parts.weekday}`}>
        <div className="roster-title">
          <h3>lista główna</h3>
          <span className="num">{main.length} z {training.max_spots} miejsc</span>
        </div>
        {main.length ? (
          <ul className="roster-list is-main" style={{ '--rows': Math.ceil(main.length / 2) }}>
            {main.map((signup, index) => (
              <SignupRow key={signup.id} signup={signup} index={index} mine={signup.user_id === currentUserId} />
            ))}
          </ul>
        ) : <p className="empty-roster">Jeszcze nikt się nie zapisał.</p>}
      </section>

      {!!reserve.length && (
        <section className="roster" aria-label={`Lista rezerwowa: ${parts.weekday}`}>
          <div className="roster-title">
            <h3>lista rezerwowa</h3>
            <span className="num">{reserve.length} {plural(reserve.length, 'osoba', 'osoby', 'osób')}</span>
          </div>
          <ul className="roster-list">
            {reserve.map((signup, index) => (
              <SignupRow key={signup.id} signup={signup} index={index} mine={signup.user_id === currentUserId} reserve />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function SignupRow({ signup, index, mine, reserve = false }) {
  const name = signup.guest_name || signup.profile?.nick || (signup.user_id ? 'Użytkownik' : 'Gość');
  const [tip, setTip] = useState(false);
  return (
    <li className={`signup-row ${mine ? 'is-mine' : ''} ${signup.guest_name ? 'is-guest' : ''}`}>
      {reserve
        ? <span className="reserve-badge num">#{index + 1}</span>
        : <span className="signup-number num">{index + 1}</span>}
      <span className="signup-avatar" aria-hidden="true">{signup.profile?.avatar_url ? <img src={signup.profile.avatar_url} alt="" width="32" height="32" loading="lazy" referrerPolicy="no-referrer" /> : initials(name)}</span>
      <span className="signup-body">
        <span className="signup-line">
          <span className="signup-name">{name}{mine ? ' (Ty)' : ''}</span>
          {signup.guest_name && (
            <button type="button" className="guest-pill" aria-expanded={tip} onClick={() => setTip(!tip)} disabled={!signup.added_by_nick}>Gość</button>
          )}
        </span>
        {signup.guest_name && tip && signup.added_by_nick && <span className="guest-note">Dodany przez: {signup.added_by_nick}</span>}
        {reserve && <span className="signup-time num">{cap(shortWeekday(signup.signed_at))}, {new Intl.DateTimeFormat('pl-PL', { timeZone: WARSAW, hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(signup.signed_at))}</span>}
      </span>
    </li>
  );
}

// ADR 0015: reakcje emoji na informacji o treningu. Reakcja należy do terminu
// (session_id); jeden emoji danego rodzaju na osobę, ponowne kliknięcie cofa.
const REACTIONS = ['👍', '❤️', '😂', '😮', '🔥', '🏐'];

function NoteReactions({ sessionId, userId }) {
  const [rows, setRows] = useState([]);
  const [nicks, setNicks] = useState({});
  const [ready, setReady] = useState(false);
  const [pending, setPending] = useState('');
  const [error, setError] = useState('');

  const fetchRows = useCallback(async () => {
    const { data, error: loadError } = await supabase
      .from('note_reactions')
      .select('emoji, user_id, created_at')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: true });
    if (loadError) { setError('Nie udało się pobrać reakcji.'); setReady(true); return; }
    const list = data || [];
    const missing = [...new Set(list.map((r) => r.user_id))];
    if (missing.length) {
      const { data: people } = await supabase.from('profiles').select('id, nick').in('id', missing);
      setNicks(Object.fromEntries((people || []).map((p) => [p.id, p.nick])));
    }
    setRows(list);
    setReady(true);
  }, [sessionId]);

  useEffect(() => { fetchRows(); }, [fetchRows]);

  const toggle = async (emoji) => {
    if (pending) return;
    setPending(emoji);
    setError('');
    const mine = rows.some((r) => r.emoji === emoji && r.user_id === userId);
    const previous = rows;
    setRows(mine
      ? rows.filter((r) => !(r.emoji === emoji && r.user_id === userId))
      : [...rows, { emoji, user_id: userId, created_at: new Date().toISOString() }]);
    const { error: saveError } = mine
      ? await supabase.from('note_reactions').delete().match({ session_id: sessionId, user_id: userId, emoji })
      : await supabase.from('note_reactions').insert({ session_id: sessionId, user_id: userId, emoji });
    if (saveError && saveError.code !== '23505') {
      setRows(previous);
      setError(/failed to fetch|network|load failed/i.test(saveError.message || '')
        ? 'Brak połączenia. Spróbuj ponownie.'
        : 'Nie udało się zapisać reakcji.');
    }
    await fetchRows();
    setPending('');
  };

  const nameOf = (id) => (id === userId ? 'Ty' : nicks[id] || 'Użytkownik');
  const groups = REACTIONS.map((emoji) => {
    const who = rows.filter((r) => r.emoji === emoji);
    return { emoji, who, mine: who.some((r) => r.user_id === userId) };
  });
  const used = groups.filter((g) => g.who.length);

  return (
    <div className="reactions">
      <div className="reaction-bar" role="group" aria-label="Reakcje na informację">
        {groups.map(({ emoji, who, mine }) => (
          <button
            key={emoji}
            type="button"
            className={`reaction-chip ${mine ? 'is-mine' : ''}`}
            aria-pressed={mine}
            aria-label={`${emoji}: ${who.length} ${plural(who.length, 'reakcja', 'reakcje', 'reakcji')}${mine ? ', w tym Twoja. Kliknij, aby cofnąć' : ''}`}
            title={who.length ? who.map((r) => nameOf(r.user_id)).join(', ') : 'Zareaguj'}
            disabled={!ready || pending === emoji}
            onClick={() => toggle(emoji)}
          >
            <span className="reaction-emoji" aria-hidden="true">{emoji}</span>
            {who.length > 0 && <span className="reaction-count num">{who.length}</span>}
          </button>
        ))}
      </div>
      {used.length > 0 && (
        <ul className="reaction-who" aria-label="Kto zareagował">
          {used.map(({ emoji, who }) => (
            <li key={emoji}><span aria-hidden="true">{emoji}</span> {who.map((r) => nameOf(r.user_id)).join(', ')}</li>
          ))}
        </ul>
      )}
      {error && <p className="reaction-error" role="alert">{error}</p>}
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
  const [busy, setBusy] = useState({});
  const [feedback, setFeedback] = useState({});
  const [leaving, setLeaving] = useState(null);

  useEffect(() => {
    if (session === null) router.replace('/login');
  }, [session, router]);

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!session) return;
    if (!silent) setLoading(true);
    setError('');
    const nowIso = new Date().toISOString();
    const { data: sessionRows, error: sessionError } = await supabase
      .from('sessions')
      .select('id, starts_at, signup_opens_at, signup_closes_at, max_spots, status, note, location, cancel_reason, cost')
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
      const { data: people } = await supabase.from('profiles').select('id, nick, avatar_url').in('id', userIds);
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

  // Zapis / wypis przez funkcje SQL (ADR 0008). Termin 30 min, limit rezerwy
  // i blokady pilnuje baza; po akcji odświeżamy listę bez migania ekranu.
  const act = useCallback(async (sessionId, kind) => {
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
  }, [load, sessions]);

  const days = useMemo(() => {
    const grouped = { monday: [], tuesday: [], other: [] };
    for (const item of sessions) {
      const weekday = new Date(item.starts_at).toLocaleDateString('en-US', { timeZone: WARSAW, weekday: 'long' }).toLowerCase();
      if (weekday === 'monday') grouped.monday.push(item);
      else if (weekday === 'tuesday') grouped.tuesday.push(item);
      else grouped.other.push(item);
    }
    // Jak w Stitch: tylko najbliższy poniedziałek i najbliższy wtorek
    grouped.monday = grouped.monday.slice(0, 1);
    grouped.tuesday = grouped.tuesday.slice(0, 1);
    return grouped;
  }, [sessions]);

  const visibleSessions = selectedDay === 'monday' ? days.monday : days.tuesday;
  const countFor = (item) => (signupsBySession[item.id] || []).slice(0, item.max_spots).length;

  if (session === undefined || !session) return null;

  const tally = (items) => {
    const taken = items.reduce((sum, item) => sum + countFor(item), 0);
    const spots = items.reduce((sum, item) => sum + (item.max_spots || 0), 0);
    return spots ? `${taken}/${spots}` : '—';
  };

  const block = (item) => (
    <TrainingBlock key={item.id} training={item} signups={signupsBySession[item.id] || []} currentUserId={session.user.id} onInfo={setInfoSession} onAction={(id, kind) => (kind === 'leave' ? setLeaving(id) : act(id, kind))} busy={busy[item.id]} feedback={feedback[item.id]} />
  );

  const emptyDay = (label) => (
    <div className="empty-day">
      <h2>{label}</h2>
      <p>Brak zaplanowanego treningu. Termin pojawi się tutaj automatycznie.</p>
      {days.other.length > 0 && <p className="sm">W bazie są też terminy w inne dni tygodnia.</p>}
    </div>
  );

  return (
    <section className="training-page" aria-label={`Treningi${profile?.nick ? ` — ${profile.nick}` : ''}`}>
      <div className="training-toolbar">
        <div className="day-switcher" role="tablist" aria-label="Wybierz dzień treningu">
          {[['monday', 'Poniedziałek'], ['tuesday', 'Wtorek']].map(([key, label]) => (
            <button key={key} type="button" role="tab" aria-selected={selectedDay === key} className={selectedDay === key ? 'active' : ''} onClick={() => setSelectedDay(key)}>
              <span>{label}</span><span className="day-count num">{tally(days[key])}</span>
            </button>
          ))}
        </div>
        <button className="refresh-button" type="button" onClick={() => load()} disabled={loading} aria-label="Odśwież listę treningów" title="Odśwież">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" /></svg>
        </button>
      </div>

      {error && <div className="msg" role="alert">Nie udało się pobrać treningów: {error}</div>}
      {loading ? <div className="training-loading">Ładowanie treningów…</div> : (
        <>
          <div className="mobile-training-grid">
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

      {infoSession && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setInfoSession(null); }}>
          <section className="info-modal" role="dialog" aria-modal="true" aria-labelledby="info-title">
            <div className="modal-head">
              <h2 id="info-title">informacja o treningu</h2>
              <button className="modal-close" type="button" onClick={() => setInfoSession(null)} aria-label="Zamknij">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
              </button>
            </div>
            <p className="modal-sub num">{dateParts(infoSession.starts_at).weekday}, {dateParts(infoSession.starts_at).date} · {formatTime(infoSession.starts_at)}–{endTime(infoSession.starts_at)}</p>
            {infoSession.location && <p className="modal-note"><strong>Miejsce:</strong> {infoSession.location}</p>}
            <p className="modal-note">{infoSession.cancel_reason || infoSession.note || (infoSession.location ? '' : 'Brak dodatkowych informacji od administratora.')}</p>
            {(infoSession.cancel_reason || infoSession.note) && <NoteReactions sessionId={infoSession.id} userId={session.user.id} />}
            <button className="btn t" type="button" onClick={() => setInfoSession(null)}>zamknij</button>
          </section>
        </div>
      )}
      {leaving && (() => {
        const target = sessions.find((item) => item.id === leaving);
        const mins = target ? Math.max(0, Math.round((new Date(target.starts_at) - new Date()) / 60000)) : 0;
        const d = Math.floor(mins / 1440), h = Math.floor((mins % 1440) / 60), m = mins % 60;
        const left = d > 0 ? `${d} ${plural(d, 'dzień', 'dni', 'dni')} i ${h} ${plural(h, 'godzina', 'godziny', 'godzin')}`
          : h > 0 ? `${h} ${plural(h, 'godzina', 'godziny', 'godzin')} i ${m} min` : `${m} min`;
        return (
          <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setLeaving(null); }}>
            <section className="info-modal" role="dialog" aria-modal="true" aria-labelledby="leave-title">
              <h2 id="leave-title">Na pewno chcesz się wypisać?</h2>
              <p className="modal-note">Do treningu zostało {left}. Twoje miejsce trafi automatycznie do pierwszej osoby z rezerwy.</p>
              <button className="btn g" type="button" onClick={() => { const id = leaving; setLeaving(null); act(id, 'leave'); }}>tak, wypisz mnie</button>
              <button className="btn t" type="button" onClick={() => setLeaving(null)}>zostaję na liście</button>
            </section>
          </div>
        );
      })()}
    </section>
  );
}
