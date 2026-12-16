'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import InvitePanel, { useCanInvite } from '../../components/InviteForm';
import { useRouter } from 'next/navigation';
import { createPortal } from 'react-dom';
import { useAuth } from '../../components/Shell';
import { IconCalendar, IconHistory, IconPlus, IconUsers, IconCalendarX, IconNote, IconUserPlus, IconPencil, IconCheck, IconClose, IconClock, IconUserMinus, IconShield } from '../../components/Icons';
import { supabase } from '../../lib/supabase';
import './admin.css';
import CardBand from '../../components/CardBand';
import { usePresence } from '../../lib/usePresence';
import { AdminTabs, DaySwitch } from '../../components/AdminSwitches';
import { useKeyboardAware } from '../../lib/useKeyboardAware';
import { billing, isEnded, money, signupState, pickForDay } from '../../lib/schedule';
import Countdown from '../../components/Countdown';

const WARSAW = 'Europe/Warsaw';
const RESERVE = 5;

// Data terminu (Warszawa) + godzina HH:MM czasu warszawskiego → ISO (z uwzględnieniem czasu letniego).
function warsawIso(dayIso, hhmm) {
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: WARSAW, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(dayIso)).split('-').map(Number);
  const [h, min] = hhmm.split(':').map(Number);
  const offsetAt = (ms) => {
    const t = new Intl.DateTimeFormat('en-US', { timeZone: WARSAW, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(new Date(ms));
    const g = (type) => Number(t.find((x) => x.type === type).value);
    return Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute')) - ms;
  };
  const guess = Date.UTC(y, m - 1, d, h, min);
  let ms = guess - offsetAt(guess);
  ms = guess - offsetAt(ms);
  return new Date(ms).toISOString();
}

function parts(iso, minutes = 90) {
  const d = new Date(iso);
  const f = (opts) => new Intl.DateTimeFormat('pl-PL', { timeZone: WARSAW, ...opts }).format(d);
  return { weekday: f({ weekday: 'long' }), date: f({ day: 'numeric', month: 'long' }), time: f({ hour: '2-digit', minute: '2-digit' }), end: new Intl.DateTimeFormat('pl-PL', { timeZone: WARSAW, hour: '2-digit', minute: '2-digit' }).format(new Date(d.getTime() + minutes * 60000)) };
}

function weekdayKey(iso) {
  return new Intl.DateTimeFormat('en-US', { timeZone: WARSAW, weekday: 'long' }).format(new Date(iso)).toLowerCase();
}

function plural(n) {
  if (n === 1) return 'trening';
  const last = n % 10;
  if (last >= 2 && last <= 4 && !(n % 100 >= 12 && n % 100 <= 14)) return 'treningi';
  return 'treningów';
}

function people(n) {
  if (n === 1) return 'osoba';
  const last = n % 10;
  if (last >= 2 && last <= 4 && !(n % 100 >= 12 && n % 100 <= 14)) return 'osoby';
  return 'osób';
}

const LATE_MINUTES = 6 * 60; // wypis krócej niż 6 h przed treningiem

function dayKey(d) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: WARSAW, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

/* „dziś, 18:15”, „wczoraj, 21:05”, a starsze „5 gru, 9:40” (czas warszawski). */
function whenLeft(iso) {
  const d = new Date(iso);
  const time = new Intl.DateTimeFormat('pl-PL', { timeZone: WARSAW, hour: '2-digit', minute: '2-digit' }).format(d);
  const now = new Date();
  if (dayKey(d) === dayKey(now)) return `dziś, ${time}`;
  if (dayKey(d) === dayKey(new Date(now.getTime() - 864e5))) return `wczoraj, ${time}`;
  const date = new Intl.DateTimeFormat('pl-PL', { timeZone: WARSAW, day: 'numeric', month: 'short' }).format(d).replace('.', '');
  return `${date}, ${time}`;
}

/* Kwoty liczy billing() z lib/schedule.js: obecni dzielą koszt między siebie,
   nieobecny ma zaległość koszt / liczba osób na liście głównej, rezerwa nie płaci. */

const SESSION_FIELDS = 'id, starts_at, signup_opens_at, signup_closes_at, duration_min, status, max_spots, cost, location, note, cancel_reason';

/* ---------- dane listy graczy jednego treningu ---------- */

function useRoster(item) {
  const [rows, setRows] = useState([]);
  const [left, setLeft] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data, error: loadError } = await supabase
      .from('signups')
      .select('id, user_id, guest_name, signed_at, absent, paid')
      .eq('session_id', item.id)
      .is('left_at', null)
      .order('signed_at', { ascending: true });
    if (loadError) { setError(loadError.message); setLoading(false); return; }
    // Log wypisów czyta tylko administrator. Gdy tabeli jeszcze nie ma (migracja
    // nie zastosowana), sekcja „Ostatnio wypisani” po prostu się nie pokazuje.
    const { data: leftData } = await supabase.from('signup_leaves')
      .select('id, user_id, guest_name, left_at, minutes_before')
      .eq('session_id', item.id).eq('removed_by_admin', false)
      .order('left_at', { ascending: false });
    const ids = [...new Set([...(data || []), ...(leftData || [])].map((r) => r.user_id).filter(Boolean))];
    let nicks = {};
    let avatars = {};
    if (ids.length) {
      const { data: people } = await supabase.from('profiles').select('id, nick, avatar_url').in('id', ids);
      nicks = Object.fromEntries((people || []).map((p) => [p.id, p.nick]));
      avatars = Object.fromEntries((people || []).map((p) => [p.id, p.avatar_url]));
    }
    const active = new Set((data || []).map((r) => r.user_id).filter(Boolean));
    const seen = new Set();
    // Najnowszy wypis każdego gracza; kto zapisał się ponownie, nie jest już „wypisany”.
    const recent = (leftData || []).filter((r) => {
      const key = r.user_id || `g:${r.guest_name}`;
      if (seen.has(key) || (r.user_id && active.has(r.user_id))) return false;
      seen.add(key);
      return true;
    });
    setRows((data || []).map((r) => ({ ...r, name: r.guest_name || nicks[r.user_id] || 'Użytkownik', avatar_url: avatars[r.user_id] || null })));
    setLeft(recent.map((r) => ({ ...r, name: r.guest_name || nicks[r.user_id] || 'Użytkownik' })));
    setError('');
    setLoading(false);
  }, [item.id]);

  useEffect(() => { load(); }, [load]);

  const limit = item.max_spots ?? 12;
  const main = rows.slice(0, limit);
  const reserve = rows.slice(limit);
  const bill = billing(item.cost, main);
  const { present, perPerson, absentShare, amountOf } = bill;
  const paid = main.filter((r) => r.paid);
  const collected = paid.reduce((sum, r) => sum + amountOf(r), 0);

  async function run(action) {
    setBusy(true); setError('');
    const { error: actionError } = await action();
    setBusy(false);
    if (actionError) setError(actionError.message);
    await load();
  }

  return {
    loading, error, busy, main, reserve, left, limit, present, paid, perPerson, absentShare, amountOf, collected,
    full: rows.length >= limit + RESERVE,
    patch: (id, values) => run(() => supabase.from('signups').update(values).eq('id', id)),
    remove: (r) => run(() => supabase.rpc('admin_remove_signup', { p_signup: r.id })),
    addGuest: async (name) => {
      setBusy(true); setError('');
      const { error: rpcError } = await supabase.rpc('admin_add_guest', { p_session: item.id, p_name: name });
      setBusy(false);
      if (rpcError) { setError(rpcError.message); return false; }
      await load();
      return true;
    },
  };
}

/* ---------- karta treningu (nagłówek, notatka, koszt, podsumowanie) ---------- */

// Ten sam stan co w widoku gracza (signupState w lib/schedule.js), żeby panel nie rozjeżdżał się z listą.
const STATE_LABEL = { cancelled: 'Odwołany', ended: 'Zakończony', soon: 'Zapisy wkrótce', open: 'Zapisy otwarte', closed: 'Zapisy zamknięte' };

function SessionCard({ item, roster, ended, onChanged }) {
  const signup = signupState(item);
  const [cost, setCost] = useState(item.cost ?? '');
  const [note, setNote] = useState(item.note ?? '');
  const [timeOpen, setTimeOpen] = useState(false);
  const [tStart, setTStart] = useState('');
  const [tEnd, setTEnd] = useState('');
  const [tClose, setTClose] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [cancelShown, cancelClosing] = usePresence(cancelOpen);
  const [noteShown, noteClosing] = usePresence(noteOpen);
  const [reason, setReason] = useState('');
  const cancelled = item.status === 'cancelled';
  const p = parts(item.starts_at, item.duration_min || 90);

  async function update(values, markSaved) {
    setBusy(true); setError(''); setSaved(false);
    const { error: updateError } = await supabase.from('sessions').update(values).eq('id', item.id);
    setBusy(false);
    if (updateError) { setError(updateError.message); return false; }
    if (markSaved) setSaved(true);
    onChanged();
    return true;
  }

  function save() {
    const numeric = cost === '' ? null : Number(cost);
    if (numeric !== null && (Number.isNaN(numeric) || numeric < 0)) { setError('Koszt musi być liczbą od zera.'); return; }
    update({ cost: numeric }, true);
  }

  async function saveNote() {
    if (await update({ note: note.trim() || null })) setNoteOpen(false);
  }

  // Godziny tylko tego jednego treningu (wzór w „Zarządzaj treningami” się nie zmienia).
  function openTimes() {
    setError('');
    setTStart(p.time);
    setTEnd(p.end);
    setTClose(item.signup_closes_at ? parts(item.signup_closes_at).time : '19:30');
    setTimeOpen(true);
  }
  async function saveTimes() {
    if (!tStart || !tEnd || !tClose) { setError('Podaj wszystkie godziny.'); return; }
    if (tClose >= tStart) { setError('Zamknięcie zapisów musi być przed startem treningu.'); return; }
    const minutes = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
    const duration = minutes(tEnd) - minutes(tStart);
    if (duration < 15 || duration > 360) { setError('Trening musi trwać od 15 minut do 6 godzin (koniec po starcie, tego samego dnia).'); return; }
    const startsAt = warsawIso(item.starts_at, tStart);
    const closesAt = warsawIso(item.starts_at, tClose);
    if (new Date(startsAt) <= new Date()) { setError('Start treningu musi być w przyszłości.'); return; }
    setBusy(true); setError('');
    const { error: rpcError } = await supabase.rpc('admin_set_session_times', { p_session: item.id, p_starts: startsAt, p_closes: closesAt, p_duration: duration });
    setBusy(false);
    if (rpcError) { setError(rpcError.message); return; }
    setTimeOpen(false);
    onChanged();
  }

  async function confirmCancel() {
    const text = reason.trim();
    if (text.length < 3) return;
    if (await update({ status: 'cancelled', cancel_reason: text })) { setCancelOpen(false); setReason(''); }
  }

  return (
    <article className={`adm-card ${ended ? 'is-ended' : ''}`}>
      {cancelled && (
        <CardBand tone="off" label="Trening odwołany" icon={<IconCalendarX />}
          action={!ended && <button className="card-band-act" type="button" disabled={busy} aria-label="Zmień powód odwołania" title="Zmień powód" onClick={() => { setReason(item.cancel_reason ?? ''); setCancelOpen(true); }}><IconPencil /></button>}>
          <strong>Nie gramy</strong>{item.cancel_reason ? ` · ${item.cancel_reason}` : ''}
        </CardBand>
      )}
      <div className="adm-head">
        <div>
          <h1>{p.weekday}</h1>
          <span className="adm-muted adm-tab">{p.date} · {timeOpen ? (
            <span className="adm-times">
              <input className="adm-input adm-time" type="time" value={tStart} onChange={(e) => setTStart(e.target.value)} aria-label="Start treningu" />
              <span>–</span>
              <input className="adm-input adm-time" type="time" value={tEnd} onChange={(e) => setTEnd(e.target.value)} aria-label="Koniec treningu" />
              <span>zamknięcie</span>
              <input className="adm-input adm-time" type="time" value={tClose} onChange={(e) => setTClose(e.target.value)} aria-label="Zamknięcie zapisów" />
              <button type="button" className="adm-chip adm-chip-save" disabled={busy} onClick={saveTimes}><IconCheck />Zapisz</button>
              <button type="button" className="adm-chip" disabled={busy} onClick={() => setTimeOpen(false)}><IconClose />Anuluj</button>
            </span>
          ) : (ended || cancelled ? <>{p.time}–{p.end}</> : (
            <button type="button" className="adm-timebtn" onClick={openTimes} aria-label="Zmień godziny tego treningu">
              {p.time}–{p.end} · <span className="adm-nowrap">zamknięcie {item.signup_closes_at ? parts(item.signup_closes_at).time : '19:30'}</span><IconPencil />
            </button>
          ))}</span>
        </div>
        {!cancelled && <span className={`adm-pill ${ended || signup === 'closed' ? 'is-ended' : ''}`}>{STATE_LABEL[signup]}</span>}
      </div>

      {item.note && <p className="adm-note-text adm-info">{item.note}</p>}

      {cancelled && !ended && <p className="adm-muted">Gracze widzą ten powód na karcie treningu. Zapisani nie muszą nic robić.</p>}

      {!ended && <div className="adm-section adm-actions">
        {cancelled
          ? <button className="adm-btn adm-btn-icon" type="button" disabled={busy} onClick={() => update({ status: 'open', cancel_reason: null })}><IconCalendar />Przywróć trening</button>
          : <button className="adm-btn adm-btn-icon" type="button" disabled={busy} onClick={() => setCancelOpen(true)}><IconCalendarX />Odwołaj trening</button>}
        {!cancelled && <button className="adm-btn adm-btn-icon adm-btn-ghost" type="button" disabled={busy} onClick={() => { setNote(item.note ?? ''); setNoteOpen(true); }}><IconNote />{item.note ? 'Edytuj powiadomienie' : 'Dodaj powiadomienie'}</button>}
        {error && <div className="adm-msg" role="alert">{error}</div>}
      </div>}
      {ended && error && <div className="adm-msg" role="alert">{error}</div>}

      {!cancelled && <div className="adm-section adm-billing">
        <div className="adm-between">
          <label htmlFor={`cost-${item.id}`}>Koszt całego treningu (zł)</label>
          <input id={`cost-${item.id}`} className="adm-input adm-cost" type="number" min="0" step="1" inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} onBlur={save} />
        </div>
        {roster && !roster.loading && (
          <div className="adm-summary" aria-label="Podsumowanie rozliczenia">
            <div><span>Obecni</span><strong>{roster.present.length}</strong></div>
            <div><span>Kwota / os.</span><strong>{money(roster.perPerson)}</strong></div>
            <div><span>Zapłacono ({roster.paid.length}/{roster.main.length})</span><strong className="adm-accent">{money(roster.collected)}</strong></div>
          </div>
        )}
      </div>}

      {signup === 'soon' && (
        <div className="adm-countdown" role="timer" aria-live="off">
          <span>zapisy ruszają za <Countdown to={item.signup_opens_at} onDone={onChanged} /></span>
          <IconClock />
        </div>
      )}

      {noteShown && createPortal((
        <div className={`adm-overlay ${noteClosing ? 'is-closing' : ''}`} role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setNoteOpen(false); }}>
          <section className="adm-modal" role="dialog" aria-modal="true" aria-labelledby={`note-t-${item.id}`}>
            <h2 id={`note-t-${item.id}`}>Powiadomienie do treningu</h2>
            <p className="adm-muted">Powiadomienie pokazuje się graczom na górze karty treningu. Zostaw puste, aby je usunąć.</p>
            <textarea className="adm-input" rows={4} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} aria-label="Powiadomienie do treningu" />
            <div className="adm-end">
              <button className="adm-btn adm-btn-back" type="button" onClick={() => setNoteOpen(false)}>Wróć</button>
              <button className="adm-btn adm-btn-save" type="button" disabled={busy} onClick={saveNote}>Zapisz</button>
            </div>
          </section>
        </div>
      ), document.body)}

      {cancelShown && createPortal((
        <div className={`adm-overlay ${cancelClosing ? 'is-closing' : ''}`} role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setCancelOpen(false); }}>
          <section className="adm-modal" role="dialog" aria-modal="true" aria-labelledby={`cancel-${item.id}`}>
            <h2 id={`cancel-${item.id}`}>{cancelled ? 'Zmienić powód odwołania?' : 'Odwołać trening?'}</h2>
            <p className="adm-muted">Powód odwołania jest wymagany i zobaczą go gracze.</p>
            <div className="adm-between"><label htmlFor={`reason-${item.id}`} className="adm-label">Powód odwołania (min. 3 znaki)</label><span className="adm-muted adm-tab">{reason.trim().length}/200</span></div>
            <textarea id={`reason-${item.id}`} className="adm-input" rows={3} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Np. awaria ogrzewania na sali" />
            <div className="adm-end">
              <button className="adm-btn adm-btn-back" type="button" onClick={() => setCancelOpen(false)}>Wróć</button>
              <button className="adm-btn adm-btn-primary" type="button" disabled={busy || reason.trim().length < 3} onClick={confirmCancel}>{cancelled ? 'Zapisz powód' : 'Potwierdź odwołanie'}</button>
            </div>
          </section>
        </div>
      ), document.body)}
    </article>
  );
}

/* ---------- lista główna i rezerwowa ---------- */

function TrashIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path className="adm-lid" d="M3 6h18M8 6V4h8v2" /><path d="M19 6l-1 14H6L5 6M10 11v6M14 11v6" />
    </svg>
  );
}

// Ptaszek rysuje się po zaznaczeniu (stan bierze z aria-pressed przycisku).
function PayMark() {
  return (
    <svg className="adm-tick" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="7" /><path d="M5 12l5 5L20 7" />
    </svg>
  );
}

// Kolor przełącznika rozlewa się od miejsca dotknięcia.
function markTouch(event) {
  const box = event.currentTarget.getBoundingClientRect();
  event.currentTarget.style.setProperty('--px', `${event.clientX - box.left}px`);
}

function PlayerRow({ r, index, roster, ended }) {
  const { busy, patch, remove, amountOf } = roster;
  const amount = amountOf(r);
  return (
    <div className={`adm-row ${r.absent ? 'is-absent' : ''}`}>
      <span className="adm-num">{index + 1}</span>
      <span className={`adm-av ${r.avatar_url ? 'has-img' : ''} ${r.guest_name ? 'is-guest' : ''}`} aria-hidden="true">{r.avatar_url ? <img src={r.avatar_url} alt="" width="32" height="32" loading="lazy" referrerPolicy="no-referrer" /> : initialsOf(r.name)}</span>
      <div className="adm-who">
        <div className="adm-name"><span>{r.name}</span>{r.guest_name && <em className="adm-guest">Gość</em>}</div>
        <span className={`adm-amount ${r.paid ? 'is-paid' : ''}`} aria-label={`${r.absent ? 'Nieobecny, zaległość' : 'Kwota'} dla ${r.name}: ${money(amount)}`}>
          {r.absent ? `Nieobecny · ${money(amount)}` : money(amount)}
        </span>
      </div>
      <div className="adm-actions">
        <button type="button" className={`adm-chip adm-toggle ${r.paid ? 'is-on' : ''}`} disabled={busy} onPointerDown={markTouch} onClick={() => patch(r.id, { paid: !r.paid })} aria-pressed={r.paid}>
          <PayMark /> {ended ? 'Zapłacił' : 'Zapł.'}
        </button>
        <button type="button" className={`adm-chip adm-toggle ${r.absent ? 'is-back' : ''}`} disabled={busy} onPointerDown={markTouch} onClick={() => patch(r.id, { absent: !r.absent })} aria-pressed={!!r.absent} aria-label={r.absent ? 'Obecny' : ended ? 'Nieobecny' : 'Nieob.'}>
          <span className="adm-swap" aria-hidden="true"><span>{ended ? 'Nieobecny' : 'Nieob.'}</span><span>Obecny</span></span>
        </button>
        {!ended && <button type="button" className="adm-chip adm-icon" disabled={busy} onClick={() => remove(r)} aria-label={`Usuń ${r.name}`}><TrashIcon /></button>}
      </div>
    </div>
  );
}

function RecentLeaves({ left }) {
  if (!left.length) return null;
  return (
    <div className="adm-left" aria-label="Ostatnio wypisani">
      <div className="adm-left-head">
        <h3><IconUserMinus />Ostatnio wypisani</h3>
        <span className="adm-muted adm-tab">{left.length} {people(left.length)}</span>
      </div>
      <div className="adm-card adm-rows">
        {left.map((r) => {
          const late = r.minutes_before != null && r.minutes_before < LATE_MINUTES;
          return (
            <div key={r.id} className="adm-row adm-left-row">
              <div className="adm-name">
                <span>{r.name}</span>
                {r.guest_name && <em className="adm-guest">Gość</em>}
                {late && <em className="adm-late" title="Wypisał się mniej niż 6 godzin przed treningiem"><span className="adm-late-long">Wypis </span>&lt;6h</em>}
              </div>
              <span className="adm-muted adm-tab adm-left-time">{whenLeft(r.left_at)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Roster({ roster, itemId, ended }) {
  const [guest, setGuest] = useState('');
  const { loading, error, busy, main, reserve, limit, full } = roster;

  async function submit(event) {
    event.preventDefault();
    const name = guest.trim();
    if (name.length < 2) return;
    if (await roster.addGuest(name)) setGuest('');
  }

  if (loading) return <p className="adm-muted is-loading">Ładowanie listy…</p>;

  return (
    <div className="adm-roster">
      <div className="adm-list-head"><h2>lista główna</h2><span className="adm-muted adm-tab">{main.length} z {limit} miejsc</span></div>
      {error && <div className="adm-msg" role="alert">{error}</div>}
      <div className="adm-card adm-rows">
        {main.map((r, index) => <PlayerRow key={r.id} r={r} index={index} roster={roster} ended={ended} />)}
        {!main.length && <p className="adm-muted adm-pad">{ended ? 'Nikt nie był zapisany.' : 'Nikt się jeszcze nie zapisał.'}</p>}
        {!ended && <form className="adm-guest-form" onSubmit={submit}>
          <input className="adm-input" type="text" maxLength={30} value={guest} onChange={(e) => setGuest(e.target.value)}
            placeholder={full ? 'Brak miejsc (lista rezerwowa pełna)' : 'Nazwa gościa'} disabled={full} aria-label="Nazwa gościa" id={`guest-${itemId}`} />
          <button className="adm-btn adm-btn-add adm-btn-icon" type="submit" disabled={busy || full}><IconUserPlus />+ Dodaj gracza</button>
        </form>}
      </div>

      {!ended && <RecentLeaves left={roster.left} />}

      {!!reserve.length && (
        <>
          <div className="adm-list-head is-stacked"><h2>lista rezerwowa</h2><span className="adm-muted">{ended ? 'Nie płacą' : 'Nie płacą · 1. osoba awansuje po usunięciu'}</span></div>
          <div className="adm-card adm-rows">
            {reserve.map((r, index) => (
              <div key={r.id} className="adm-row">
                <span className="adm-num">{index + 1}</span>
                <div className="adm-who"><div className="adm-name"><span>{r.name}</span>{r.guest_name && <em className="adm-guest">Gość</em>}</div></div>
                {!ended && <div className="adm-actions">
                  <button type="button" className="adm-chip adm-icon" disabled={busy} onClick={() => roster.remove(r)} aria-label={`Usuń ${r.name}`}><TrashIcon /></button>
                </div>}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function DayColumn({ item, onChanged, onCount }) {
  const roster = useRoster(item);
  const count = roster.loading ? null : `${roster.main.length}/${roster.limit}`;
  useEffect(() => { if (count) onCount(item.id, count); }, [item.id, count, onCount]);
  const cancelled = item.status === 'cancelled';
  const ended = isEnded(item);
  return (
    <div className={`adm-col ${ended ? 'is-ended' : ''}`}>
      <SessionCard item={item} roster={cancelled ? null : roster} ended={ended} onChanged={onChanged} />
      {!cancelled && <Roster roster={roster} itemId={item.id} ended={ended} />}
    </div>
  );
}

/* ---------- para treningów obok siebie (telefon: jeden naraz, przełącza DaySwitch) ---------- */

function TrainingPair({ items, labels, empty, day, animate, dir, onChanged, onCount }) {
  return (
    <div className="adm-two adm-week">
      {items.map((item, i) => (
        <div key={item?.id || `pusty-${i}`} className={`adm-col ${day === i ? '' : 'adm-day-off'} ${animate ? 'day-in' : ''}`} style={{ '--dx': dir ?? (i ? '1' : '-1') }}>
          {item
            ? <DayColumn item={item} onChanged={onChanged} onCount={onCount} />
            : <div className="adm-card"><h1>{labels[i]}</h1><p className="adm-muted">{empty}</p></div>}
        </div>
      ))}
    </div>
  );
}

/* Cofanie w czasie po zakończonych treningach: okno dwóch kolejnych treningów przesuwa się o jeden. */
function EndedPager({ range, canOlder, canNewer, onOlder, onNewer }) {
  const arrow = (d) => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
  return (
    <div className="adm-pager">
      <span className="adm-pager-range num">{range}</span>
      <button type="button" className="adm-pager-btn" disabled={!canOlder} onClick={onOlder}>{arrow('m15 18-6-6 6-6')}Poprzedni trening</button>
      <button type="button" className="adm-pager-btn is-next" disabled={!canNewer} onClick={onNewer}>Następny trening{arrow('m9 18 6-6-6-6')}</button>
    </div>
  );
}

/* ---------- numer do BLIK (sekcja „Moje płatności” w profilu graczy) ---------- */

function BlikCard() {
  const [row, setRow] = useState(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    supabase.from('settings').select('id, blik_phone').order('id').limit(1).maybeSingle()
      .then(({ data, error: e }) => { if (e) setError(e.message); else setRow(data || null); });
  }, []);

  function edit() { setDraft(row?.blik_phone || ''); setError(''); setEditing(true); }

  async function save() {
    const val = draft.trim();
    if (val === (row?.blik_phone || '')) { setEditing(false); return; }
    if (val && !/^[+\d][\d\s-]{6,19}$/.test(val)) { setError('Wpisz numer telefonu, np. +48 600 123 456.'); return; }
    if (!row) { setError('Brak wiersza ustawień w bazie.'); return; }
    setBusy(true); setError('');
    const { error: e } = await supabase.from('settings').update({ blik_phone: val || null }).eq('id', row.id);
    setBusy(false);
    if (e) { setError(e.message); return; }
    setRow({ ...row, blik_phone: val || null }); setEditing(false);
  }

  return (
    <article className="adm-card adm-blik">
      <div className="adm-loc">
        {editing
          ? <label className="adm-label" htmlFor="blik-phone">Numer do BLIK (widzą go gracze w „Moich płatnościach”)</label>
          : <span className="adm-label">Numer do BLIK (widzą go gracze w „Moich płatnościach”)</span>}
        {editing ? (
          <div className="adm-loc-row">
            <input
              id="blik-phone" className="adm-input adm-loc-input" type="tel" inputMode="tel" maxLength={20} autoFocus
              value={draft} onChange={(e) => setDraft(e.target.value)} onFocus={(e) => e.target.select()}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } else if (e.key === 'Escape') { e.preventDefault(); setEditing(false); } }}
              placeholder="Np. +48 600 123 456" disabled={busy}
            />
            <button type="button" className="adm-loc-btn adm-loc-ok" onClick={save} disabled={busy} aria-label="Zapisz numer do BLIK"><IconCheck /></button>
            <button type="button" className="adm-loc-btn adm-loc-cancel" onClick={() => setEditing(false)} disabled={busy} aria-label="Anuluj zmianę numeru"><IconClose /></button>
          </div>
        ) : (
          <div className="adm-loc-row">
            <span className={row?.blik_phone ? 'adm-loc-text adm-tab' : 'adm-loc-text adm-muted'}>{row?.blik_phone || 'Nie ustawiono'}</span>
            <button type="button" className="adm-loc-edit" onClick={edit} disabled={!row && !error} aria-label="Zmień numer do BLIK" title="Zmień numer do BLIK"><IconPencil /></button>
          </div>
        )}
        {error && <div className="adm-msg" role="alert">{error}</div>}
      </div>
    </article>
  );
}

/* ---------- strona ---------- */


/* ---------- zarządzanie: dzień cykliczny + wstrzymanie następnego treningu ---------- */

function PauseNext({ item, onChanged }) {
  const [open, setOpen] = useState(false);
  const [shown, closing] = usePresence(open);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const paused = item.status === 'cancelled';
  const p = parts(item.starts_at);
  const label = `${p.weekday} ${p.date}`;

  async function run(values) {
    setBusy(true); setError('');
    const { error: e } = await supabase.from('sessions').update(values).eq('id', item.id);
    setBusy(false);
    if (e) { setError(e.message); return; }
    setOpen(false); setReason(''); onChanged();
  }

  return (
    <div className="adm-card adm-pause">
      {paused ? (
        <>
          <div className="adm-banner"><strong>Wstrzymany: {label}</strong><span>{item.cancel_reason}</span></div>
          <button className="adm-btn" type="button" disabled={busy} onClick={() => run({ status: 'open', cancel_reason: null })}>Wznów trening {p.date}</button>
        </>
      ) : (
        <button className="adm-btn" type="button" disabled={busy} onClick={() => setOpen(true)}>Wstrzymaj następny trening {p.date}</button>
      )}
      {error && <div className="adm-msg" role="alert">{error}</div>}
      {shown && createPortal((
        <div className={`adm-overlay ${closing ? 'is-closing' : ''}`} role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <section className="adm-modal" role="dialog" aria-modal="true" aria-labelledby={`pause-${item.id}`}>
            <h2 id={`pause-${item.id}`}>Wstrzymać trening {label}?</h2>
            <p className="adm-muted">Powód jest wymagany i zobaczą go gracze.</p>
            <div className="adm-between"><label htmlFor={`pr-${item.id}`} className="adm-label">Powód (min. 3 znaki)</label><span className="adm-muted adm-tab">{reason.trim().length}/200</span></div>
            <textarea id={`pr-${item.id}`} className="adm-input" rows={3} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Np. sala zajęta, przerwa świąteczna" />
            <div className="adm-end">
              <button className="adm-btn adm-btn-back" type="button" onClick={() => setOpen(false)}>Wróć</button>
              <button className="adm-btn adm-btn-primary" type="button" disabled={busy || reason.trim().length < 3} onClick={() => run({ status: 'cancelled', cancel_reason: reason.trim() })}>Potwierdź wstrzymanie</button>
            </div>
          </section>
        </div>
      ), document.body)}
    </div>
  );
}

function WeeklyCard({ title, day, current, onChanged }) {
  const [cost, setCost] = useState(current?.cost ?? '');
  const [location, setLocation] = useState(current?.location ?? '');
  const [editingLoc, setEditingLoc] = useState(false);
  const [locDraft, setLocDraft] = useState('');
  const [locBusy, setLocBusy] = useState(false);
  const [toast, setToast] = useState('');
  const toastTimer = useRef(null);
  const [toastShown, toastClosing] = usePresence(toast);
  const [note, setNote] = useState(current?.note ?? '');
  const [editingNote, setEditingNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');
  const [noteBusy, setNoteBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  async function save() {
    const numeric = cost === '' ? null : Number(cost);
    if (numeric !== null && (Number.isNaN(numeric) || numeric < 0)) { setError('Koszt musi być liczbą od zera.'); return; }
    setBusy(true); setError(''); setSaved(false);
    const { error: e } = await supabase.rpc('admin_save_weekly', { p_day: day, p_cost: numeric, p_location: location, p_note: editingNote ? noteDraft : note });
    setBusy(false);
    if (e) { setError(e.message); return; }
    if (editingNote) { setNote(noteDraft); setEditingNote(false); }
    setSaved(true); onChanged();
  }

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  function showToast(text) {
    setToast(text);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 3000);
  }

  function editLocation() { setLocDraft(location); setError(''); setEditingLoc(true); }
  function cancelLocation() { setEditingLoc(false); }

  // Zapisuje tylko lokalizację: koszt i notatka idą w wersji zapisanej w bazie,
  // więc niezapisane zmiany w tych polach nie są przy okazji zapisywane.
  async function saveLocation() {
    const val = locDraft.trim();
    if (!val) { setEditingLoc(false); return; }
    if (val === location) { setEditingLoc(false); return; }
    setLocBusy(true); setError('');
    const { error: e } = await supabase.rpc('admin_save_weekly', { p_day: day, p_cost: current?.cost ?? null, p_location: val, p_note: current?.note ?? '' });
    setLocBusy(false);
    if (e) { setError(e.message); return; }
    setLocation(val); setEditingLoc(false);
    showToast(`Zmieniono lokalizację (${title}): ${val}`);
    onChanged();
  }

  function editNote() { setNoteDraft(note); setError(''); setEditingNote(true); }
  function cancelNote() { setEditingNote(false); }

  // Zapisuje tylko notatkę (tak jak lokalizację): koszt i lokalizacja idą w wersji zapisanej.
  async function saveNote() {
    const val = noteDraft.trim();
    if (val === note.trim()) { setEditingNote(false); return; }
    setNoteBusy(true); setError('');
    const { error: e } = await supabase.rpc('admin_save_weekly', { p_day: day, p_cost: current?.cost ?? null, p_location: location, p_note: val });
    setNoteBusy(false);
    if (e) { setError(e.message); return; }
    setNote(val); setEditingNote(false);
    showToast(val ? `Zapisano notatkę (${title}).` : `Usunięto notatkę (${title}).`);
    onChanged();
  }

  return (
    <article className="adm-card">
      <div className="adm-head">
        <div>
          <h1>{title}</h1>
          <span className="adm-muted">co tydzień · 20:00–21:30 · zamknięcie 19:30</span>
        </div>
        <span className="adm-pill">Cykliczny</span>
      </div>
      <div className="adm-section">
        <p className="adm-muted">Te ustawienia obowiązują wszystkie nadchodzące {title === 'Poniedziałek' ? 'poniedziałki' : 'wtorki'} i nowe terminy.</p>
        <div className="adm-loc">
          {editingNote
            ? <label className="adm-label" htmlFor={`w-note-${day}`}>Notatka na karcie treningu</label>
            : <span className="adm-label">Notatka na karcie treningu</span>}
          {editingNote ? (
            <div className="adm-note-edit">
              <textarea
                id={`w-note-${day}`} className="adm-input adm-note-input" rows={2} maxLength={300} autoFocus
                value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)} onFocus={(e) => e.target.select()}
                onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); cancelNote(); } }}
                placeholder="Np. Proszę zabrać głośnik..." disabled={noteBusy}
              />
              <div className="adm-end">
                <button type="button" className="adm-loc-btn adm-loc-cancel" onClick={cancelNote} disabled={noteBusy} aria-label="Anuluj zmianę notatki"><IconClose /></button>
                <button type="button" className="adm-loc-btn adm-loc-ok" onClick={saveNote} disabled={noteBusy} aria-label="Zapisz notatkę"><IconCheck /></button>
              </div>
            </div>
          ) : (
            <div className="adm-note-row">
              <span className={note ? 'adm-note-text' : 'adm-note-text is-empty'}>{note || 'Brak notatki'}</span>
              <button type="button" className="adm-loc-edit" onClick={editNote} aria-label={`Edytuj notatkę dla: ${title}`} title="Edytuj notatkę"><IconPencil /></button>
            </div>
          )}
        </div>
        <div className="adm-loc">
          {editingLoc
            ? <label className="adm-label" htmlFor={`w-loc-${day}`}>Lokalizacja (adres sali)</label>
            : <span className="adm-label">Lokalizacja (adres sali)</span>}
          {editingLoc ? (
            <div className="adm-loc-row">
              <input
                id={`w-loc-${day}`} className="adm-input adm-loc-input" type="text" maxLength={120} autoFocus
                value={locDraft} onChange={(e) => setLocDraft(e.target.value)} onFocus={(e) => e.target.select()}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); saveLocation(); } else if (e.key === 'Escape') { e.preventDefault(); cancelLocation(); } }}
                placeholder="Np. ul. Zagajnikowa 9" disabled={locBusy}
              />
              <button type="button" className="adm-loc-btn adm-loc-ok" onClick={saveLocation} disabled={locBusy} aria-label="Zapisz lokalizację"><IconCheck /></button>
              <button type="button" className="adm-loc-btn adm-loc-cancel" onClick={cancelLocation} disabled={locBusy} aria-label="Anuluj zmianę lokalizacji"><IconClose /></button>
            </div>
          ) : (
            <div className="adm-loc-row">
              <span className={location ? 'adm-loc-text' : 'adm-loc-text adm-muted'}>{location || 'Nie ustawiono'}</span>
              <button type="button" className="adm-loc-edit" onClick={editLocation} aria-label={`Zmień lokalizację dla: ${title}`} title="Zmień lokalizację"><IconPencil /></button>
            </div>
          )}
        </div>
        <div className="adm-between">
          <label htmlFor={`w-cost-${day}`}>Koszt całego treningu (zł)</label>
          <input id={`w-cost-${day}`} className="adm-input adm-cost" type="number" min="0" step="1" inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} />
        </div>
        {error && <div className="adm-msg" role="alert">{error}</div>}
        {saved && <div className="adm-msg" role="status">Zapisano.</div>}
        {toastShown && <div className={`adm-toast ${toastClosing ? 'is-closing' : ''}`} role="status">{toastShown}</div>}
        <div className="adm-end"><button className="adm-btn adm-btn-save" type="button" disabled={busy} onClick={save}>Zapisz</button></div>
      </div>
    </article>
  );
}

function ManageDay({ title, day, current, next, onChanged }) {
  return (
    <div className="adm-stack">
      <WeeklyCard key={`${current?.id}-${current?.cost}`} title={title} day={day} current={current} onChanged={onChanged} />
      {next
        ? <PauseNext key={`${next.id}-${next.status}`} item={next} onChanged={onChanged} />
        : <div className="adm-card adm-pause"><p className="adm-muted">Następny trening ({title.toLowerCase()}) nie jest jeszcze utworzony, więc nie można go wstrzymać.</p></div>}
    </div>
  );
}

/* ---------- użytkownicy: statystyki obecności i płatności ---------- */

function shortDate(iso) {
  return new Intl.DateTimeFormat('pl-PL', { timeZone: WARSAW, day: 'numeric', month: 'short' }).format(new Date(iso)).replace('.', '');
}

function initialsOf(value = '?') {
  return value.trim().split(/\s+/).slice(0, 2).map((part) => part[0] || '').join('').toUpperCase() || '?';
}

/* Treningi gracza z listy głównej (pierwsze max_spots zapisów), które się już odbyły
   i nie zostały odwołane. Obecny płaci koszt / obecni; nieobecny ma zaległość
   koszt / lista główna (billing w lib/schedule.js). Rezerwa nie płaci. */
async function loadAttendance() {
  const { data: rows, error } = await supabase.from('sessions')
    .select('id, starts_at, max_spots, cost, location, status, duration_min')
    .lt('starts_at', new Date(Date.now() - 15 * 60000).toISOString()).neq('status', 'cancelled')
    .order('starts_at', { ascending: false });
  if (error) throw error;
  const sessions = (rows || []).filter((s) => isEnded(s));
  if (!sessions?.length) return {};

  const signups = [];
  const ids = sessions.map((s) => s.id);
  for (let i = 0; i < ids.length; i += 100) {
    for (let from = 0; ; from += 1000) {
      const { data, error: e } = await supabase.from('signups')
        .select('id, session_id, user_id, signed_at, absent, paid')
        .in('session_id', ids.slice(i, i + 100)).is('left_at', null)
        .order('signed_at', { ascending: true }).order('id', { ascending: true })
        .range(from, from + 999);
      if (e) throw e;
      signups.push(...(data || []));
      if (!data || data.length < 1000) break;
    }
  }

  const bySession = {};
  for (const r of signups) (bySession[r.session_id] ||= []).push(r);
  const byUser = {};
  for (const s of sessions) {
    const main = (bySession[s.id] || []).slice(0, s.max_spots ?? 12);
    const bill = billing(s.cost, main);
    for (const r of main) {
      if (!r.user_id) continue;
      (byUser[r.user_id] ||= []).push({ signupId: r.id, startsAt: s.starts_at, location: s.location, amount: bill.amountOf(r), absent: !!r.absent, paid: !!r.paid });
    }
  }
  return byUser;
}

function timesLabel(n) {
  return `${n} ${n === 1 ? 'raz' : 'razy'}`;
}

/* Ile razy każdy gracz sam się wypisał (bez usunięć przez administratora).
   Gdy logu jeszcze nie ma w bazie, zwraca null i licznik się nie pokazuje. */
async function loadLeaveCounts() {
  const counts = {};
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from('signup_leaves').select('user_id')
      .eq('removed_by_admin', false).not('user_id', 'is', null)
      .order('id', { ascending: true }).range(from, from + 999);
    if (error) return null;
    for (const r of data || []) counts[r.user_id] = (counts[r.user_id] || 0) + 1;
    if (!data || data.length < 1000) break;
  }
  return counts;
}

function UserStatsModal({ user, games, leaves, closing, onClose, onToggle, busyId, canGrant, isMe, roleBusy, onSetRole }) {
  const closeRef = useRef(null);
  const [confirmRole, setConfirmRole] = useState(false);
  useEffect(() => { setConfirmRole(false); }, [user.id, user.role]);
  useEffect(() => {
    if (closing) return undefined;
    closeRef.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [closing, onClose]);

  const attended = games.filter((g) => !g.absent).length;
  const paidGames = games.filter((g) => g.paid);
  const unpaidGames = games.filter((g) => !g.paid);
  const unpaidSum = unpaidGames.reduce((sum, g) => sum + g.amount, 0);
  const list = (items) => (items.length ? items.map((g) => shortDate(g.startsAt)).join(', ') : 'brak');

  return createPortal((
    <div className={`adm-overlay ${closing ? 'is-closing' : ''}`} role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="adm-modal adm-stats" role="dialog" aria-modal="true" aria-labelledby="stats-name">
        <header className="adm-stats-head">
          <span className={`adm-stats-av ${user.avatar_url ? 'has-img' : ''}`} aria-hidden="true">
            {user.avatar_url ? <img src={user.avatar_url} alt="" width="44" height="44" referrerPolicy="no-referrer" /> : initialsOf(user.nick)}
          </span>
          <div className="adm-stats-who">
            <h2 id="stats-name">{user.nick}</h2>
            <span className="adm-muted">{user.email}</span>
          </div>
          <button ref={closeRef} type="button" className="adm-loc-btn adm-loc-cancel" onClick={onClose} aria-label="Zamknij podsumowanie gracza"><IconClose /></button>
        </header>

        <div className="adm-stats-body">
          <div className="adm-between adm-stats-cols"><span>Obecność na treningach</span><span>Status płatności</span></div>
          {games.length ? (
            <div className="adm-stats-list">
              {games.map((g) => {
                const p = parts(g.startsAt);
                return (
                  <div key={g.signupId} className="adm-stats-row">
                    <div className="adm-who">
                      <span className="adm-stats-date">{shortDate(g.startsAt)} · {p.weekday}</span>
                      <span className="adm-muted adm-tab">20:00{g.location ? ` · ${g.location}` : ''} · {money(g.amount)}{g.absent ? ' · nieobecny' : ''}</span>
                    </div>
                    <button
                      type="button" className={`adm-pay ${g.paid ? 'is-paid' : ''}`} disabled={busyId === g.signupId}
                      onClick={() => onToggle(g)} aria-pressed={g.paid}
                      aria-label={g.paid ? `Opłacony (${shortDate(g.startsAt)}). Kliknij, aby cofnąć.` : `Nieopłacony (${shortDate(g.startsAt)}). Kliknij, aby oznaczyć jako opłacony.`}
                    >
                      {g.paid ? <IconCheck /> : <IconClock />}{g.paid ? 'Opłacony' : 'Nieopłacony'}
                    </button>
                  </div>
                );
              })}
            </div>
          ) : <p className="adm-muted adm-stats-empty">Gracz nie był jeszcze obecny na żadnym zakończonym treningu.</p>}
        </div>

        <footer className="adm-stats-foot">
          <div className={`adm-stats-totals ${leaves == null ? '' : 'has-two'}`}>
            <div className="adm-between"><strong>Treningów łącznie</strong><span className="adm-stats-total">{attended}</span></div>
            {leaves != null && (
              <div className="adm-between"><strong>Wypisał się</strong><span className="adm-stats-total" aria-label={`Wypisał się: ${timesLabel(leaves)}`}>{timesLabel(leaves)}</span></div>
            )}
          </div>
          <div className="adm-stats-split">
            <div><span>Opłacone ({paidGames.length}):</span><span>{list(paidGames)}</span></div>
            <div className={unpaidGames.length ? 'is-due' : ''}><span>Nieopłacone ({unpaidGames.length}):</span><span>{list(unpaidGames)}{unpaidGames.length ? ` · ${money(unpaidSum)}` : ''}</span></div>
          </div>
          {canGrant && !isMe && (
            <div className="adm-stats-role">
              {confirmRole ? (
                <>
                  <span className="adm-stats-role-q">{user.role === 'admin' ? `Odebrać ${user.nick} uprawnienia admina?` : `Nadać ${user.nick} uprawnienia admina?`}</span>
                  <div className="adm-stats-role-btns">
                    <button type="button" className="adm-btn adm-btn-ghost" disabled={roleBusy} onClick={() => setConfirmRole(false)}>anuluj</button>
                    <button type="button" className="adm-btn adm-btn-primary" disabled={roleBusy} onClick={() => onSetRole(user.role === 'admin' ? 'user' : 'admin')}>
                      {roleBusy ? 'zapisuję…' : user.role === 'admin' ? 'odbierz' : 'nadaj'}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <span className="adm-stats-role-q"><strong>Uprawnienia</strong><span className="adm-muted">{user.role === 'admin' ? 'admin' : 'gracz'}</span></span>
                  <button type="button" className="adm-btn adm-btn-icon" onClick={() => setConfirmRole(true)}>
                    <IconShield /><span>{user.role === 'admin' ? 'odbierz admina' : 'nadaj admina'}</span>
                  </button>
                </>
              )}
            </div>
          )}
        </footer>
      </section>
    </div>
  ), document.body);
}

const PAGE = 15;
const guestKey = (name) => name.trim().replace(/\s+/g, ' ').toLowerCase();
const signupsWord = (n) => (n === 1 ? 'zapis' : n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14) ? 'zapisy' : 'zapisów');

/* Wyszukiwarka graczy i gości: lekkie pole z samym podkreśleniem + filtry. */
function SearchBar({ id, value, onChange, placeholder, filters, filter, onFilter }) {
  return (
    <div className="adm-search">
      <div className="adm-search-field">
        <svg className="adm-search-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input id={id} className="adm-search-input" type="search" value={value} placeholder={placeholder} aria-label={placeholder} autoComplete="off" onChange={(e) => onChange(e.target.value)} />
        {value && <button type="button" className="adm-search-clear" aria-label="Wyczyść wyszukiwanie" onClick={() => { onChange(''); document.getElementById(id)?.focus(); }}><IconClose /></button>}
      </div>
      <div className="adm-filters" role="group" aria-label="Filtr">
        {filters.map(([key, label]) => (
          <button key={key} type="button" className="adm-filter" aria-pressed={filter === key} onClick={() => onFilter(key)}>{label}</button>
        ))}
      </div>
    </div>
  );
}

function MoreButton({ shown, total, onMore }) {
  if (shown >= total) return null;
  return <button type="button" className="adm-btn adm-more" onClick={onMore}>Wczytaj więcej <span className="adm-muted">({shown} z {total})</span></button>;
}

/* Goście: nazwa + kto dodał + notatka admina (tabela guest_notes, klucz = znormalizowana nazwa). */
function GuestsSection() {
  const [guests, setGuests] = useState(null);
  const [notes, setNotes] = useState({});
  const [notesOff, setNotesOff] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [openKey, setOpenKey] = useState(null);
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    (async () => {
      const [{ data: rows, error: e1 }, { data: noteRows, error: e2 }] = await Promise.all([
        supabase.from('signups').select('guest_name, added_by_nick, signed_at').not('guest_name', 'is', null).order('signed_at', { ascending: false }).limit(2000),
        supabase.from('guest_notes').select('name_key, note'),
      ]);
      if (!alive) return;
      if (e1) { setError(e1.message); setGuests([]); return; }
      if (e2) setNotesOff(true); // tabela notatek jeszcze nie istnieje
      const map = new Map();
      for (const r of rows || []) {
        const key = guestKey(r.guest_name);
        if (!key) continue;
        const g = map.get(key) || { key, name: r.guest_name.trim(), by: new Set(), count: 0, last: r.signed_at };
        g.count += 1;
        if (r.added_by_nick) g.by.add(r.added_by_nick);
        map.set(key, g);
      }
      setGuests([...map.values()].map((g) => ({ ...g, by: [...g.by] })));
      setNotes(Object.fromEntries((noteRows || []).map((n) => [n.name_key, n.note])));
    })();
    return () => { alive = false; };
  }, []);

  const gq = query.trim().toLowerCase();
  const shownGuests = (guests || []).filter((g) => (!gq || `${g.name} ${g.by.join(' ')}`.toLowerCase().includes(gq))
    && (filter === 'all' || (filter === 'note' ? !!notes[g.key] : !notes[g.key])));
  const guestsFiltered = !!gq || filter !== 'all';

  async function saveNote(g) {
    setBusy(true); setError('');
    const note = draft.trim() || null;
    const { error: e } = await supabase.from('guest_notes').upsert({ name_key: g.key, guest_name: g.name, note, updated_at: new Date().toISOString() });
    setBusy(false);
    if (e) { setError(e.message); return; }
    setNotes((all) => ({ ...all, [g.key]: note }));
    setEditing(null);
  }

  return (
    <div className="adm-manage adm-guests">
      <div className="adm-between">
        <div>
          <h1>goście</h1>
          <p className="adm-muted">Goście nie mają kont: lista powstaje z zapisów. Notatka jest przypięta do nazwy gościa.</p>
        </div>
        <span className="adm-muted adm-tab">{guests ? (guestsFiltered ? `znaleziono ${shownGuests.length} z ${guests.length}` : guests.length) : ''}</span>
      </div>
      <SearchBar id="guests-search" value={query} onChange={(v) => { setQuery(v); setLimit(PAGE); }} placeholder="Szukaj gościa lub tego, kto go dodał"
        filters={[['all', 'Wszyscy'], ['note', 'Z notatką'], ['nonote', 'Bez notatki']]} filter={filter} onFilter={(f) => { setFilter(f); setLimit(PAGE); }} />
      {error && <div className="adm-msg" role="alert">{error}</div>}
      {notesOff && <div className="adm-msg" role="status">Notatki admina będą dostępne po dodaniu tabeli guest_notes w bazie.</div>}
      {!guests ? <p className="adm-muted is-loading">Ładowanie gości…</p> : (
        <div className="adm-card adm-users">
          {shownGuests.slice(0, limit).map((g) => {
            const open = openKey === g.key;
            const note = notes[g.key];
            return (
              <div key={g.key} className="vc-item">
                <button type="button" className="vc-head" aria-expanded={open} onClick={() => { setOpenKey(open ? null : g.key); setEditing(null); }}>
                  <span className="adm-who">
                    <span className="adm-name"><span>{g.name}</span><em className="adm-guest">Gość</em></span>
                    <span className="adm-muted">dodany przez: {g.by.length ? g.by.join(', ') : 'brak danych'} · {g.count} {signupsWord(g.count)}</span>
                  </span>
                  <span className={`vc-flag ${note ? 'has' : ''}`}>{note ? 'notatka' : 'brak notatki'}</span>
                  <span className="vc-chev" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg></span>
                </button>
                {open && (
                  <div className="vc-body">
                    {editing === g.key ? (
                      <div className="adm-note-edit">
                        <textarea className="adm-input adm-note-input" rows={3} maxLength={300} value={draft} onChange={(e) => setDraft(e.target.value)} aria-label={`Notatka admina o gościu ${g.name}`} placeholder="Notatka widoczna tylko dla adminów" autoFocus />
                        <div className="adm-actions">
                          <button type="button" className="adm-chip adm-chip-save" disabled={busy} onClick={() => saveNote(g)}><IconCheck />Zapisz</button>
                          <button type="button" className="adm-chip" disabled={busy} onClick={() => setEditing(null)}><IconClose />Anuluj</button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <p className={`adm-note-text ${note ? '' : 'is-empty'}`}>{note || 'Brak notatki admina'}</p>
                        {!notesOff && <div className="adm-actions"><button type="button" className="adm-chip" onClick={() => { setDraft(note || ''); setEditing(g.key); }}><IconPencil />{note ? 'Edytuj notatkę' : 'Dodaj notatkę'}</button></div>}
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          {!shownGuests.length && <p className="adm-muted adm-empty">{guests.length ? (gq ? `Brak wyników dla „${query.trim()}”.` : 'Brak gości w tym filtrze.') : 'Brak gości.'}</p>}
        </div>
      )}
      {guests && <MoreButton shown={Math.min(limit, shownGuests.length)} total={shownGuests.length} onMore={() => setLimit((n) => n + PAGE)} />}
    </div>
  );
}

function UsersTab({ meId }) {
  const canInvite = useCanInvite();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [users, setUsers] = useState(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [limit, setLimit] = useState(PAGE);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [games, setGames] = useState(null);
  const [leaveCounts, setLeaveCounts] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [payBusy, setPayBusy] = useState('');
  const [roleBusy, setRoleBusy] = useState(false);
  const [toast, setToast] = useState('');
  const toastTimer = useRef(null);
  const [toastShown, toastClosing] = usePresence(toast);

  const load = useCallback(async () => {
    const { data, error: e } = await supabase.rpc('admin_list_users');
    if (e) { setError(e.message); return; }
    setError('');
    const list = data || [];
    const ids = list.map((u) => u.id);
    let avatars = {};
    if (ids.length) {
      const { data: people } = await supabase.from('profiles').select('id, avatar_url').in('id', ids);
      avatars = Object.fromEntries((people || []).map((p) => [p.id, p.avatar_url]));
    }
    setUsers(list.map((u) => ({ ...u, avatar_url: avatars[u.id] || null })));
  }, []);

  const loadGames = useCallback(async () => {
    try { setGames(await loadAttendance()); } catch (e) { setError(e.message); setGames({}); }
  }, []);

  useEffect(() => { load(); loadGames(); loadLeaveCounts().then(setLeaveCounts); }, [load, loadGames]);
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const selected = useMemo(() => (users || []).find((u) => u.id === selectedId) || null, [users, selectedId]);
  const [modalUser, modalClosing] = usePresence(selected);
  const close = useCallback(() => setSelectedId(null), []);

  function showToast(text) {
    setToast(text);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 3000);
  }

  async function toggle(u) {
    setBusyId(u.id); setError('');
    const { error: e } = await supabase.rpc('admin_set_blocked', { p_user: u.id, p_blocked: !u.blocked });
    setBusyId('');
    if (e) setError(e.message); else load();
  }

  // Tylko konto właściciela (ten sam warunek co zaproszenia); serwer sprawdza to ponownie.
  async function setRole(user, role) {
    setRoleBusy(true);
    try {
      const { data } = await supabase.auth.getSession();
      const res = await fetch('/api/uprawnienia', {
        method: 'POST', cache: 'no-store',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token || ''}` },
        body: JSON.stringify({ user: user.id, role }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) { showToast(j.error || 'Nie udało się zmienić uprawnień.'); return; }
      setUsers((all) => (all || []).map((u) => (u.id === user.id ? { ...u, role } : u)));
      showToast(role === 'admin' ? `${user.nick} ma teraz uprawnienia admina.` : `${user.nick} nie jest już adminem.`);
    } catch { showToast('Brak połączenia. Spróbuj ponownie.'); }
    finally { setRoleBusy(false); }
  }

  async function togglePaid(user, game) {
    const paid = !game.paid;
    setPayBusy(game.signupId);
    const { error: e } = await supabase.from('signups').update({ paid }).eq('id', game.signupId);
    setPayBusy('');
    if (e) { showToast(`Nie udało się zapisać: ${e.message}`); return; }
    setGames((all) => ({ ...all, [user.id]: (all[user.id] || []).map((g) => (g.signupId === game.signupId ? { ...g, paid } : g)) }));
    showToast(`${user.nick} (${shortDate(game.startsAt)}): ${paid ? 'oznaczono jako opłacony' : 'oznaczono jako nieopłacony'}.`);
  }

  const q = query.trim().toLowerCase();
  const unpaidOf = (id) => (games?.[id] || []).filter((g) => !g.paid);
  const debtors = games ? (users || []).filter((u) => unpaidOf(u.id).length).length : null;
  const matches = (u) => (filter === 'all' ? true
    : filter === 'admin' ? u.role === 'admin'
      : filter === 'unpaid' ? unpaidOf(u.id).length > 0
        : !!u.blocked);
  let shown = (users || []).filter((u) => (!q || `${u.nick} ${u.email}`.toLowerCase().includes(q)) && matches(u));
  /* Przy filtrze „Nieopłacone” najwięcej zaległości na górze. */
  if (filter === 'unpaid') shown = [...shown].sort((a, b) => unpaidOf(b.id).length - unpaidOf(a.id).length || a.nick.localeCompare(b.nick, 'pl'));
  const usersFiltered = !!q || filter !== 'all';

  const countText = users ? (usersFiltered ? `znaleziono ${shown.length} z ${users.length}` : `${users.length} ${users.length === 1 ? 'konto' : (users.length % 10 >= 2 && users.length % 10 <= 4 && !(users.length % 100 >= 12 && users.length % 100 <= 14)) ? 'konta' : 'kont'}`) : '';

  return (
    <div className="adm-manage">
      <div className="adm-between">
        <div>
          <h1>użytkownicy</h1>
          <p className="adm-muted">Kliknij wiersz gracza, aby zobaczyć podsumowanie jego obecności i płatności.{canInvite && countText ? ` · ${countText}` : ''}</p>
        </div>
        {canInvite
          ? <button type="button" className="adm-btn adm-btn-primary adm-btn-icon adm-head-invite" aria-expanded={inviteOpen} aria-controls="inv-panel" onClick={() => setInviteOpen((o) => !o)}><IconPlus /><span>Zaproś osobę</span></button>
          : <span className="adm-muted adm-tab">{countText}</span>}
      </div>
      {canInvite && <InvitePanel open={inviteOpen} onClose={() => setInviteOpen(false)} />}
      <SearchBar id="users-search" value={query} onChange={(v) => { setQuery(v); setLimit(PAGE); }} placeholder="Szukaj po nicku lub e-mailu"
        filters={[['all', 'Wszyscy'], ['admin', 'Admini'], ['blocked', 'Zablokowani'], ['unpaid', debtors ? `Nieopłacone (${debtors})` : 'Nieopłacone']]} filter={filter} onFilter={(f) => { setFilter(f); setLimit(PAGE); }} />
      {error && <div className="adm-msg" role="alert">{error}</div>}
      {!users ? <p className="adm-muted is-loading">Ładowanie użytkowników…</p> : (
        <div className="adm-card adm-users">
          {shown.slice(0, limit).map((u) => {
            const mine = games?.[u.id] || [];
            const unpaidGames = mine.filter((g) => !g.paid);
            const unpaid = unpaidGames.length;
            const attended = mine.filter((g) => !g.absent).length;
            return (
              <div key={u.id} className={`adm-row adm-user-row ${u.blocked ? 'is-absent' : ''} ${selectedId === u.id ? 'is-selected' : ''}`} onClick={() => setSelectedId(u.id)}>
                <button type="button" className="adm-user-open" onClick={(e) => { e.stopPropagation(); setSelectedId(u.id); }} aria-haspopup="dialog" aria-label={`Pokaż podsumowanie: ${u.nick}`}>
                  <span className="adm-who">
                    <span className="adm-name"><span>{u.nick}</span>{u.role === 'admin' && <em className="adm-guest">Admin</em>}{u.blocked && <em className="adm-guest">Zablokowany</em>}</span>
                    <span className="adm-muted">{u.email}</span>
                  </span>
                </button>
                <div className="adm-user-side">
                  {games && <span className="adm-user-count adm-tab">{attended} {plural(attended)}{unpaid ? ` · ${unpaid} nieopł.` : ''}{unpaid && filter === 'unpaid' ? ` · ${money(unpaidGames.reduce((sum, g) => sum + g.amount, 0))}` : ''}</span>}
                  {u.id !== meId && (
                    <button className="adm-btn" type="button" disabled={busyId === u.id} onClick={(e) => { e.stopPropagation(); toggle(u); }}>{u.blocked ? 'Odblokuj' : 'Zablokuj'}</button>
                  )}
                </div>
              </div>
            );
          })}
          {!shown.length && <p className="adm-muted adm-empty">{q ? `Brak wyników dla „${query.trim()}”.`
            : filter === 'unpaid' ? (games ? 'Nikt nie ma nieopłaconych treningów.' : 'Ładowanie płatności…')
              : 'Brak użytkowników w tym filtrze.'}</p>}
        </div>
      )}
      {users && <MoreButton shown={Math.min(limit, shown.length)} total={shown.length} onMore={() => setLimit((n) => n + PAGE)} />}
      {modalUser && (
        <UserStatsModal
          user={modalUser} games={games?.[modalUser.id] || []} leaves={leaveCounts ? (leaveCounts[modalUser.id] || 0) : null} closing={modalClosing}
          onClose={close} onToggle={(g) => togglePaid(modalUser, g)} busyId={payBusy}
          canGrant={canInvite} isMe={modalUser.id === meId} roleBusy={roleBusy} onSetRole={(role) => setRole(modalUser, role)}
        />
      )}
      {toastShown && <div className={`adm-toast ${toastClosing ? 'is-closing' : ''}`} role="status">{toastShown}</div>}
      <GuestsSection />
    </div>
  );
}

const TAB_ICON = { current: <IconCalendar />, manage: <IconPlus />, ended: <IconHistory />, users: <IconUsers /> };
const TABS = [
  ['current', 'Najbliższe treningi'],
  ['manage', 'Zarządzaj treningami'],
  ['ended', 'Zakończone treningi'],
  ['users', 'Użytkownicy'],
];

export default function AdminPage() {
  const { session, profile } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState('current');
  const [day, setDay] = useState(0); // telefon: 0 = lewa kolumna (wcześniejszy trening), 1 = prawa
  const [dayTouched, setDayTouched] = useState(false); // przejście między dniami tylko po wyborze
  const [offset, setOffset] = useState(0); // zakończone: ile treningów wstecz od najnowszego
  const [pageDir, setPageDir] = useState(null); // kierunek ostatniego cofnięcia/przesunięcia (animacja wejścia)
  const [tick, setTick] = useState(0); // co minutę: trening, który właśnie się skończył, przechodzi do zakończonych
  const [upcoming, setUpcoming] = useState([]);
  const [recent, setRecent] = useState([]);
  const [past, setPast] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const isAdmin = profile?.role === 'admin' && !profile?.blocked;
  useKeyboardAware();
  const [counts, setCounts] = useState({});
  const setCount = useCallback((id, value) => setCounts((all) => (all[id] === value ? all : { ...all, [id]: value })), []);

  useEffect(() => {
    if (session === null) router.replace('/login');
    else if (session && profile && !isAdmin) router.replace('/');
  }, [session, profile, isAdmin, router]);

  const load = useCallback(async () => {
    setError('');
    const now = Date.now();
    const nowIso = new Date(now).toISOString();
    const [next, near, prev] = await Promise.all([
      supabase.from('sessions').select(SESSION_FIELDS).gte('starts_at', nowIso).order('starts_at', { ascending: true }).limit(20),
      supabase.from('sessions').select(SESSION_FIELDS).gte('starts_at', new Date(now - 14 * 864e5).toISOString()).order('starts_at', { ascending: true }).limit(30),
      supabase.from('sessions').select(SESSION_FIELDS).lt('starts_at', new Date(now - 90 * 60000).toISOString()).order('starts_at', { ascending: false }).limit(40),
    ]);
    const failure = next.error || near.error || prev.error;
    if (failure) setError(failure.message);
    else { setUpcoming(next.data || []); setRecent(near.data || []); setPast(prev.data || []); }
    setLoading(false);
  }, []);

  useEffect(() => { if (isAdmin) load(); }, [isAdmin, load]);
  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 60000);
    return () => clearInterval(timer);
  }, []);

  // Najbliższe treningi: dla każdego dnia najbliższy trening, który jeszcze się nie skończył (także gdy zapisy dopiero ruszą,
  // wtedy karta pokazuje odliczanie). Gdy nie ma żadnego nadchodzącego, zostaje ostatni zakończony (pickForDay w lib/schedule.js).
  const nearest = useMemo(() => {
    const now = new Date();
    const forDay = (key) => {
      const list = recent.filter((s) => weekdayKey(s.starts_at) === key);
      return list.find((s) => !isEnded(s, now)) || pickForDay(list, now)?.item;
    };
    return [forDay('monday'), forDay('tuesday')];
  }, [recent, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  // Zakończone treningi (bez odwołanych), od najnowszego.
  const ended = useMemo(() => {
    const all = new Map();
    for (const s of [...past, ...recent]) if (isEnded(s) && s.status !== 'cancelled') all.set(s.id, s);
    return [...all.values()].sort((a, b) => new Date(b.starts_at) - new Date(a.starts_at));
  }, [past, recent, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const endedPair = [ended[offset + 1], ended[offset]]; // starszy po lewej, nowszy po prawej
  // Zarządzanie: wzór bierzemy z najbliższego nadchodzącego terminu, wstrzymać można kolejny.
  const manage = useMemo(() => ({
    monday: upcoming.find((s) => weekdayKey(s.starts_at) === 'monday'),
    tuesday: upcoming.find((s) => weekdayKey(s.starts_at) === 'tuesday'),
  }), [upcoming]);
  const nextOf = (key) => upcoming.filter((s) => weekdayKey(s.starts_at) === key)[1];
  const shownPair = tab === 'ended' ? endedPair : [nearest[0], nearest[1]];
  const capital = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const days = shownPair.map((item, i) => {
    if (!item) return { label: tab === 'ended' ? (i ? 'Nowszy' : 'Starszy') : (i ? 'Wtorek' : 'Poniedziałek'), detail: 'brak terminu' };
    const p = parts(item.starts_at);
    const extra = item.status === 'cancelled' ? 'odwołany' : counts[item.id];
    return { label: capital(p.weekday), detail: [p.date, extra].filter(Boolean).join(' · ') };
  });
  const pairRange = (() => {
    const dates = endedPair.filter(Boolean).map((s) => parts(s.starts_at).date);
    return dates.length === 2 ? `${dates[0]} – ${dates[1]}` : dates[0] || 'brak zakończonych treningów';
  })();
  const changeTab = (next) => {
    setTab(next);
    setDay(next === 'ended' ? 1 : 0); // zakończone: zaczynamy od najnowszego (prawa kolumna)
    setDayTouched(false);
    setPageDir(null);
  };
  const step = (by) => { setPageDir(by > 0 ? '-1' : '1'); setOffset((o) => o + by); };

  if (!session || !isAdmin) return null;

  return (
    <section className={`adm-page ${tab === 'current' || tab === 'ended' ? 'has-dayswitch' : ''}`}>
      <div className="adm-topbar">
        <AdminTabs tabs={TABS} icons={TAB_ICON} value={tab} onChange={changeTab} />
      </div>

      {(tab === 'current' || tab === 'ended') && (
        <DaySwitch days={days} value={day} onChange={(i) => { setDayTouched(true); setDay(i); }} />
      )}

      {error && <div className="adm-msg" role="alert">Nie udało się pobrać treningów: {error}</div>}
      {loading ? <p className="adm-muted is-loading">Ładowanie treningów…</p> : (
        <div key={tab} className="tab-in">
          {tab === 'current' && (
            <TrainingPair items={[nearest[0], nearest[1]]} labels={['poniedziałek', 'wtorek']}
              empty="Brak terminu. Dodaj go w zakładce „Zarządzaj treningami”." day={day} animate={dayTouched} onChanged={load} onCount={setCount} />
          )}

          {tab === 'ended' && (
            <>
              <EndedPager range={pairRange} canOlder={offset + 2 < ended.length} canNewer={offset > 0} onOlder={() => step(1)} onNewer={() => step(-1)} />
              <TrainingPair items={endedPair} labels={['starszy trening', 'nowszy trening']} empty="Brak wcześniejszego zakończonego treningu."
                day={day} animate={dayTouched || pageDir !== null} dir={pageDir} onChanged={load} onCount={setCount} />
            </>
          )}

          {tab === 'manage' && (
            <div className="adm-stack">
              <BlikCard />
              <div className="adm-two">
                <ManageDay title="Poniedziałek" day={1} current={manage.monday} next={nextOf('monday')} onChanged={load} />
                <ManageDay title="Wtorek" day={2} current={manage.tuesday} next={nextOf('tuesday')} onChanged={load} />
              </div>
            </div>
          )}

          {tab === 'users' && <UsersTab meId={session.user.id} />}

        </div>
      )}
    </section>
  );
}
