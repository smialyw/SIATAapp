'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { WARSAW, billing, isEnded, money } from '../lib/schedule';
import { closeDetailsSmoothly, usePresence } from '../lib/usePresence';

const PAGE = 10;

function fmt(iso, opts) {
  return new Intl.DateTimeFormat('pl-PL', { timeZone: WARSAW, ...opts }).format(new Date(iso));
}
const dateLine = (iso) => `${fmt(iso, { day: 'numeric', month: 'long' })} · ${fmt(iso, { weekday: 'long' })}`;
const shortDate = (iso) => fmt(iso, { day: 'numeric', month: 'short' }).replace('.', '');
const time = (iso) => fmt(iso, { hour: '2-digit', minute: '2-digit' });

function Chevron() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>;
}
function CopyIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" /></svg>;
}

/* Pobiera treningi, na które gracz jest zapisany (aktywne zapisy), wszystkie zapisy
   tych treningów (pozycja na liście, skład, rozliczenie) i nicki graczy. */
async function loadMine(userId) {
  const { data: mine, error } = await supabase.from('signups').select('session_id')
    .eq('user_id', userId).is('left_at', null);
  if (error) throw error;
  const ids = [...new Set((mine || []).map((r) => r.session_id))];
  if (!ids.length) return [];

  const sessions = [];
  const signups = [];
  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100);
    const { data: s, error: e1 } = await supabase.from('sessions')
      .select('id, starts_at, max_spots, cost, status, location').in('id', chunk);
    if (e1) throw e1;
    sessions.push(...(s || []));
    const { data: r, error: e2 } = await supabase.from('signups')
      .select('id, session_id, user_id, guest_name, signed_at, absent, paid')
      .in('session_id', chunk).is('left_at', null)
      .order('signed_at', { ascending: true }).order('id', { ascending: true });
    if (e2) throw e2;
    signups.push(...(r || []));
  }

  const userIds = [...new Set(signups.map((r) => r.user_id).filter(Boolean))];
  let nicks = {};
  for (let i = 0; i < userIds.length; i += 100) {
    const { data } = await supabase.from('profiles').select('id, nick').in('id', userIds.slice(i, i + 100));
    for (const p of data || []) nicks[p.id] = p.nick;
  }

  const bySession = {};
  for (const r of signups) (bySession[r.session_id] ||= []).push({ ...r, name: r.guest_name || nicks[r.user_id] || 'Użytkownik' });

  return sessions.map((s) => {
    const rows = bySession[s.id] || [];
    const limit = s.max_spots ?? 12;
    const main = rows.slice(0, limit);
    const reserve = rows.slice(limit);
    const index = rows.findIndex((r) => r.user_id === userId);
    const me = rows[index] || null;
    const onMain = index > -1 && index < limit;
    const bill = billing(s.cost, main);
    return {
      ...s, main, reserve, me, onMain,
      position: onMain ? index + 1 : index - limit + 1,
      amount: me && onMain ? bill.amountOf(me) : 0,
    };
  }).sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
}

function EndedItem({ t, userId }) {
  const status = t.status === 'cancelled' ? 'odwołany'
    : !t.onMain ? `rezerwa #${t.position}`
    : t.me?.absent ? 'nieobecny' : 'obecny';
  return (
    <details className="pt-item pt-ended">
      <summary onClick={closeDetailsSmoothly}>
        <span className="pt-main">
          <span className="pt-title">{dateLine(t.starts_at)}</span>
          <span className="pt-sub num">{time(t.starts_at)}{t.location ? ` · ${t.location}` : ''} · {t.main.length}/{t.max_spots ?? 12}</span>
        </span>
        <span className={`pt-tag ${status === 'obecny' ? 'is-on' : ''}`}>{status}</span>
        <span className="pt-chev"><Chevron /></span>
      </summary>
      <div className="pt-players">
        <span className="pt-label">lista główna</span>
        <ol style={{ '--rows': Math.ceil(t.main.length / 2) }}>
          {t.main.map((r) => (
            <li key={r.id} className={`${r.user_id === userId ? 'is-mine' : ''} ${r.absent ? 'is-absent' : ''}`}>
              <span>{r.name}{r.user_id === userId ? ' (Ty)' : ''}</span>
              {(r.guest_name || r.absent) && (
                <span className="pt-tags">{r.absent && <em>Nieob.</em>}{r.guest_name && <em>Gość</em>}</span>
              )}
            </li>
          ))}
        </ol>
        {!!t.reserve.length && (
          <>
            <span className="pt-label">lista rezerwowa</span>
            <ol style={{ '--rows': Math.ceil(t.reserve.length / 2) }}>{t.reserve.map((r) => <li key={r.id} className={r.user_id === userId ? 'is-mine' : ''}><span>{r.name}{r.user_id === userId ? ' (Ty)' : ''}</span>{r.guest_name && <span className="pt-tags"><em>Gość</em></span>}</li>)}</ol>
          </>
        )}
      </div>
    </details>
  );
}

export default function ProfileTrainings({ userId }) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [blik, setBlik] = useState(null);
  const [shown, setShown] = useState(PAGE);
  const [copied, setCopied] = useState('');
  const copyTimer = useRef(null);
  const [copiedShown, copiedClosing] = usePresence(copied);

  const load = useCallback(async () => {
    try { setItems(await loadMine(userId)); setError(''); }
    catch (e) { setError(e.message || 'Nie udało się pobrać treningów.'); setItems([]); }
  }, [userId]);

  useEffect(() => {
    load();
    supabase.rpc('blik_phone').then(({ data }) => setBlik(data || ''));
  }, [load]);
  useEffect(() => () => clearTimeout(copyTimer.current), []);

  async function copy() {
    const digits = (blik || '').replace(/[^\d+]/g, '');
    try { await navigator.clipboard.writeText(digits); setCopied('Skopiowano numer.'); }
    catch { setCopied('Nie udało się skopiować. Zaznacz numer ręcznie.'); }
    clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopied(''), 2500);
  }

  const now = new Date();
  const upcoming = (items || []).filter((t) => !isEnded(t, now));
  const ended = (items || []).filter((t) => isEnded(t, now) && t.status !== 'cancelled').reverse();
  const payments = ended.filter((t) => t.onMain);
  const due = payments.filter((t) => !t.me?.paid).reduce((sum, t) => sum + t.amount, 0);

  return (
    <>
      <div className="profil-group">
        <h2>zapisane treningi</h2>
        <div className="profil-card pt-card">
          {!items && <p className="pt-empty is-loading">Ładowanie…</p>}
          {error && <p className="pt-empty" role="alert">{error}</p>}
          {items && !upcoming.length && !error && <p className="pt-empty">Nie jesteś zapisany na żaden nadchodzący trening.</p>}
          {upcoming.map((t) => (
            <div key={t.id} className="pt-item pt-row">
              <span className="pt-main">
                <span className="pt-title">{dateLine(t.starts_at)}</span>
                <span className="pt-sub num">{time(t.starts_at)}{t.location ? ` · ${t.location}` : ''}</span>
              </span>
              <span className={`pt-tag ${t.status === 'cancelled' ? '' : t.onMain ? 'is-on' : 'is-reserve'}`}>
                {t.status === 'cancelled' ? 'odwołany' : t.onMain ? `lista główna #${t.position}` : `rezerwa #${t.position}`}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="profil-group">
        <h2>zakończone treningi</h2>
        <div className="profil-card pt-card">
          {items && !ended.length && !error && <p className="pt-empty">Nie masz jeszcze zakończonych treningów.</p>}
          {!items && <p className="pt-empty is-loading">Ładowanie…</p>}
          {ended.slice(0, shown).map((t) => <EndedItem key={t.id} t={t} userId={userId} />)}
          {ended.length > shown && (
            <button type="button" className="pt-more" onClick={() => setShown((n) => n + PAGE)}>pokaż więcej ({ended.length - shown})</button>
          )}
        </div>
      </div>

      <div className="profil-group">
        <h2>moje płatności</h2>
        <div className="profil-card pt-card">
          <div className="pt-due">
            <div className="pt-due-sum">
              <span className="pt-label">do zapłaty</span>
              <strong className="num">{money(due)}</strong>
            </div>
            <div className="pt-blik">
              <span className="pt-label">BLIK na telefon</span>
              {blik ? (
                <span className="pt-blik-row">
                  <span className="num pt-blik-num">{blik}</span>
                  <button type="button" className="pt-copy" onClick={copy} aria-label={`Kopiuj numer do BLIK ${blik}`} title="Kopiuj numer"><CopyIcon /></button>
                </span>
              ) : <span className="pt-sub">{blik === null ? 'Ładowanie…' : 'Administrator nie podał jeszcze numeru.'}</span>}
            </div>
          </div>
          {copiedShown && <div className={`pt-toast ${copiedClosing ? 'is-closing' : ''}`} role="status">{copiedShown}</div>}
          {items && !payments.length && !error && <p className="pt-empty">Brak rozliczeń. Pojawią się po pierwszym treningu z listy głównej.</p>}
          {payments.slice(0, shown).map((t) => (
            <div key={t.id} className="pt-item pt-row">
              <span className="pt-main">
                <span className="pt-title">{shortDate(t.starts_at)} · {fmt(t.starts_at, { weekday: 'long' })}</span>
                <span className="pt-sub num">{money(t.amount)}{t.me?.absent ? ' · zaległość za nieobecność' : ''}</span>
              </span>
              <span className={`pt-tag ${t.me?.paid ? 'is-on' : 'is-due'}`}>{t.me?.paid ? 'zapłacone' : 'niezapłacone'}</span>
            </div>
          ))}
          {payments.length > shown && (
            <button type="button" className="pt-more" onClick={() => setShown((n) => n + PAGE)}>pokaż więcej ({payments.length - shown})</button>
          )}
        </div>
      </div>
    </>
  );
}
