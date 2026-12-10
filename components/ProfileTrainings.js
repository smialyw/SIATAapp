'use client';
import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { WARSAW, isEnded, money } from '../lib/schedule';
import { playerStats, plural } from '../lib/trainings';
import { closeDetailsSmoothly, usePresence } from '../lib/usePresence';

const PAGE = 10;

const initials = (name = '?') => name.trim().split(/s+/).slice(0, 2).map((p) => p[0] || '').join('').toUpperCase();

// Mały awatar w skali tekstu listy (20 px przy 14 px tekstu); gość i brak zdjęcia: inicjały.
function Av({ r }) {
  return (
    <b className={`pt-av ${r.avatar_url ? 'has-img' : ''}`} aria-hidden="true">
      {r.avatar_url ? <img src={r.avatar_url} alt="" width="20" height="20" loading="lazy" referrerPolicy="no-referrer" /> : initials(r.name)}
    </b>
  );
}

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

function Check() {
  return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 5 5L20 7" /></svg>;
}

// Wiersz historii: jeden trening, jedna data. Po prawej kwota i status płatności
// (zapłacone ścicha do tekstu z ptaszkiem, kolor ma tylko dług) albo „rezerwa”, gdy nie było płatności.
function EndedItem({ t, userId }) {
  const absent = t.onMain && t.me?.absent;
  return (
    <details className="pt-item pt-ended">
      <summary onClick={closeDetailsSmoothly}>
        <span className="pt-main">
          <span className="pt-title">{dateLine(t.starts_at)}</span>
          <span className="pt-sub num">{time(t.starts_at)}{t.location ? ` · ${t.location}` : ''} · {t.main.length}/{t.max_spots ?? 12}{absent ? ' · nieobecny' : ''}</span>
        </span>
        {t.onMain ? (
          <span className="pt-right">
            <span className="num pt-amt">{money(t.amount)}</span>
            {t.me?.paid
              ? <span className="pt-quiet"><Check />zapłacone</span>
              : <span className="pt-tag is-due">niezapłacone</span>}
          </span>
        ) : <span className="pt-tag">{`rezerwa #${t.position}`}</span>}
        <span className="pt-chev"><Chevron /></span>
      </summary>
      <div className="pt-players">
        <span className="pt-label">lista główna</span>
        <ol style={{ '--rows': Math.ceil(t.main.length / 2) }}>
          {t.main.map((r) => (
            <li key={r.id} className={`${r.user_id === userId ? 'is-mine' : ''} ${r.absent ? 'is-absent' : ''} ${r.guest_name ? 'is-guest' : ''}`}>
              <Av r={r} />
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
            <ol style={{ '--rows': Math.ceil(t.reserve.length / 2) }}>{t.reserve.map((r) => <li key={r.id} className={`${r.user_id === userId ? 'is-mine' : ''} ${r.guest_name ? 'is-guest' : ''}`}><Av r={r} /><span>{r.name}{r.user_id === userId ? ' (Ty)' : ''}</span>{r.guest_name && <span className="pt-tags"><em>Gość</em></span>}</li>)}</ol>
          </>
        )}
      </div>
    </details>
  );
}

// inline: statystyki wewnątrz karty zawodnika (bez własnego nagłówka i obramowania)
export function ProfileStats({ data, inline = false }) {
  const { items, error } = data;
  const { ready, played, spent, streak } = playerStats(data);
  const Wrap = ({ children }) => (inline
    ? <div className="pt-stats pt-stats-in" role="group" aria-label="Moje statystyki">{children}</div>
    : (
      <div className="profil-group">
        <h2>moje statystyki</h2>
        <div className="profil-card pt-stats">{children}</div>
      </div>
    ));
  return (
    <Wrap>
        {error ? <p className="pt-empty" role="alert">Nie udało się policzyć statystyk.</p> : (
          <dl aria-busy={!items}>
            <div className="pt-stat is-lead">
              <dt>{ready ? plural(played, 'rozegrany trening', 'rozegrane treningi', 'rozegranych treningów') : 'rozegrane treningi'}</dt>
              <dd className="num">{ready ? played : '–'}</dd>
            </div>
            <div className="pt-stat">
              <dt>wydane na treningi</dt>
              <dd className="num">{ready ? money(spent) : '–'}</dd>
            </div>
            <div className="pt-stat">
              <dt>seria</dt>
              <dd><span className="num">{ready ? streak : '–'}</span>{ready && <small>{plural(streak, 'tydzień', 'tygodnie', 'tygodni')} z rzędu</small>}</dd>
            </div>
          </dl>
        )}
    </Wrap>
  );
}

export default function ProfileTrainings({ userId, data }) {
  const { items, error } = data;
  const [blik, setBlik] = useState(null);
  const [shown, setShown] = useState(PAGE);
  const [copied, setCopied] = useState('');
  const copyTimer = useRef(null);
  const [copiedShown, copiedClosing] = usePresence(copied);

  useEffect(() => {
    supabase.rpc('blik_phone').then(({ data: phone }) => setBlik(phone || ''));
  }, []);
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
  const owed = payments.filter((t) => !t.me?.paid);
  const due = owed.reduce((sum, t) => sum + t.amount, 0);
  const unpaid = owed.length;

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
        <h2>historia gier i płatności</h2>
        <div className="profil-card pt-card">
          {!items && <p className="pt-empty is-loading">Ładowanie…</p>}
          {error && <p className="pt-empty" role="alert">{error}</p>}
          {items && !error && due > 0 && (
            <div className="pt-owe">
              <div className="pt-owe-sum">
                <span className="pt-label">do zapłaty · {unpaid} {plural(unpaid, 'trening', 'treningi', 'treningów')}</span>
                <strong className="num">{money(due)}</strong>
              </div>
              <div className="pt-owe-blik">
                <span className="pt-label">BLIK na telefon</span>
                {blik ? (
                  <span className="pt-blik-row">
                    <span className="num pt-blik-num">{blik}</span>
                    <button type="button" className="pt-copy" onClick={copy} aria-label={`Kopiuj numer do BLIK ${blik}`} title="Kopiuj numer"><CopyIcon /></button>
                  </span>
                ) : <span className="pt-sub">{blik === null ? 'Ładowanie…' : 'Administrator nie podał jeszcze numeru.'}</span>}
              </div>
            </div>
          )}
          {items && !error && due === 0 && payments.length > 0 && (
            <div className="pt-clear">
              <span className="pt-clear-mark"><Check /></span>
              <span><strong>Wszystko opłacone</strong><small>Nic nie czeka na zapłatę.</small></span>
            </div>
          )}
          {copiedShown && <div className={`pt-toast ${copiedClosing ? 'is-closing' : ''}`} role="status">{copiedShown}</div>}
          {items && !ended.length && !error && <p className="pt-empty">Nie masz jeszcze zakończonych treningów. Rozliczenia pojawią się po pierwszym treningu z listy głównej.</p>}
          {ended.slice(0, shown).map((t) => <EndedItem key={t.id} t={t} userId={userId} />)}
          {ended.length > shown && (
            <button type="button" className="pt-more" onClick={() => setShown((n) => n + PAGE)}>pokaż więcej ({ended.length - shown})</button>
          )}
        </div>
      </div>
    </>
  );
}
