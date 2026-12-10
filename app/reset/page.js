'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../components/Shell';
import { supabase } from '../../lib/supabase';
import '../login/login.css';
import '../zaproszenie/zaproszenie.css';

// Ekran po kliknięciu linku „Resetuj hasło” z maila. Link tworzy sesję odzyskiwania,
// więc wystarczy ustawić nowe hasło. Wygląd jak /zaproszenie (te same style).

const MAP = {
  'New password should be different from the old password.': 'Wybierz hasło inne niż dotychczasowe.',
  'Password is known to be weak and easy to guess, please choose a different one.': 'To hasło jest zbyt łatwe do odgadnięcia. Wybierz inne.',
  'Auth session missing!': 'Link wygasł. Poproś o nowy na stronie logowania.',
};

function resetError(error) {
  const text = error?.message || '';
  if (MAP[text]) return MAP[text];
  if (/failed to fetch|network|load failed/i.test(text)) return 'Brak połączenia. Sprawdź internet i spróbuj ponownie.';
  if (/at least \d+ characters/i.test(text)) return 'Hasło musi mieć co najmniej 8 znaków.';
  if (/rate limit|too many/i.test(text)) return 'Za dużo prób. Poczekaj chwilę i spróbuj ponownie.';
  return 'Nie udało się zmienić hasła. Spróbuj ponownie.';
}

const Arrow = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
);
const Tick = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
);

export default function Reset() {
  const { session } = useAuth();
  const router = useRouter();
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const pwOk = pw.length >= 8;
  // Formularz tylko po wejściu z linku z maila (zdarzenie PASSWORD_RECOVERY zapamiętane w Shell
  // albo jeszcze nieprzetworzony fragment adresu). Zalogowany zwykłym logowaniem wraca na stronę główną.
  const [recovery, setRecovery] = useState(null);
  useEffect(() => {
    const hash = typeof window !== 'undefined' && /type=recovery/.test(window.location.hash);
    if (hash) sessionStorage.setItem('siata-recovery', '1');
    setRecovery(hash || sessionStorage.getItem('siata-recovery') === '1');
  }, []);
  useEffect(() => {
    if (session && recovery === false && !done) router.replace('/');
  }, [session, recovery, done, router]);

  async function submit(e) {
    e.preventDefault(); setErr('');
    if (!pwOk || busy) return;
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return setErr(resetError(error));
    sessionStorage.removeItem('siata-recovery');
    setDone(true);
    setTimeout(() => router.push('/'), 2200);
  }

  if (session === undefined || (session && recovery === null) || (session && recovery === false && !done)) {
    return (
      <div className="iv iv-solo">
        <section className="iv-in" aria-busy="true">
          <h2 className="iv-h2">Sprawdzam link…</h2>
          <p className="iv-sub">To zajmie chwilę.</p>
          <div className="iv-skel" aria-hidden="true"><i style={{ width: '60%' }} /><i /><i style={{ width: '40%' }} /></div>
        </section>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="iv iv-solo">
        <section className="iv-in">
          <h1 className="iv-h1">Link już nie działa.</h1>
          <p className="lg-lead">Link do zmiany hasła jest jednorazowy i wygasa po pewnym czasie. Na stronie logowania wybierz „Nie pamiętasz hasła?” i poproś o nowy.</p>
          <Link className="btn t iv-cta" href="/login"><span>Przejdź do logowania</span><Arrow /></Link>
        </section>
      </div>
    );
  }

  if (done) {
    return (
      <div className="iv iv-solo">
        <section className="iv-in iv-ok" role="status">
          <svg width="56" height="56" viewBox="0 0 56 56" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle className="ring" cx="28" cy="28" r="22" style={{ color: 'var(--accent)' }} />
            <path className="chk" d="m19 29 6.5 6.5L37.5 22" />
          </svg>
          <h1 className="iv-h1">Hasło zmienione.</h1>
          <p className="lg-lead">Za chwilę przeniesiemy Cię na listę treningów.</p>
          <Link className="btn t iv-cta" href="/"><span>Przejdź do treningów</span><Arrow /></Link>
        </section>
      </div>
    );
  }

  return (
    <div className="iv iv-solo">
      <section className="iv-in" aria-label="Nowe hasło">
        <h1 className="iv-h1">Ustaw nowe hasło.</h1>
        <p className="iv-sub">Użyjesz go przy następnym logowaniu.</p>
        {session.user?.email && (
          <div className="iv-acct">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></svg>
            <div><small>Konto</small><b>{session.user.email}</b></div>
          </div>
        )}
        <form className="lg-form" onSubmit={submit} noValidate>
          <div className="lg-f">
            <div className="lbl">
              <label htmlFor="rs-pw">Nowe hasło</label>
              <button type="button" onClick={() => setShow(!show)}>{show ? 'Ukryj' : 'Pokaż'}</button>
            </div>
            <input id="rs-pw" type={show ? 'text' : 'password'} autoComplete="new-password" placeholder="min. 8 znaków" value={pw}
              aria-describedby="rs-pw-hint" onChange={(e) => setPw(e.target.value)} />
            <p className={`iv-hint ${pwOk ? 'ok' : ''}`} id="rs-pw-hint"><Tick /><span>Co najmniej 8 znaków</span></p>
          </div>
          {err && <p className="msg" role="alert">{err}</p>}
          <button className="btn s" disabled={!pwOk || busy}>
            <span>{busy ? 'Zapisuję…' : 'Zapisz hasło'}</span>
            <Arrow />
          </button>
        </form>
      </section>
    </div>
  );
}
