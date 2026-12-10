'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../components/Shell';
import './login.css';

const MAP = {
  'Invalid login credentials': 'Nieprawidłowy e-mail lub hasło.',
  'Email not confirmed': 'Najpierw potwierdź adres e-mail (link w wiadomości).',
  'Signups not allowed for this instance': 'Konto można założyć tylko z zaproszenia od admina.',
};

export default function Login() {
  const router = useRouter();
  const { session } = useAuth();
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  // Zalogowana osoba nie ma tu czego szukać (menu i awatar są już widoczne): odsyłamy na stronę główną.
  // Wyjątek: zaproszona osoba, która nie ustawiła jeszcze hasła, trafia na /zaproszenie (robi to Shell).
  const mustFinish = !!session?.user?.invited_at && !session.user.user_metadata?.haslo_ustawione;
  const signedIn = !!session && !mustFinish;
  useEffect(() => { if (signedIn) router.replace('/'); }, [signedIn, router]);

  const to = (m) => { setMode(m); setErr(''); setMsg(''); };

  async function submit(e) {
    e.preventDefault(); setErr(''); setMsg(''); setBusy(true);
    const origin = location.origin;
    let error;
    if (mode === 'login') {
      ({ error } = await supabase.auth.signInWithPassword({ email, password: pw }));
      if (!error) return router.push('/');
    } else {
      ({ error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: origin + '/reset' }));
      if (!error) setMsg('Jeśli konto istnieje, wysłaliśmy link do ustawienia nowego hasła.');
    }
    if (error) setErr(MAP[error.message] || error.message);
    setBusy(false);
  }

  const label = mode === 'login' ? 'Zaloguj się' : 'Wyślij link';

  if (session === undefined || signedIn) return null; // sprawdzamy sesję / trwa przekierowanie, formularz nie miga

  return (
    <div className="lg">
      <section>
        <h1 className="hero">Zapisuj mi się tutaj RRRAZ!</h1>
        <p className="lg-lead quoteSenti">
          „Myślę o niej tutaj cały czas<br />
          Zapomniałem jak to było, ale pamiętam ten smak<br />
          Morza szum, sól na jej ustach, biały piasek w włosach<br />
          Opalona skóra, muszę lato uratować”
          <span className="sm tv" style={{ marginLeft: 8, whiteSpace: 'nowrap' }}>- Sentino "Lato"</span>
        </p>
        <div className="lg-facts">
          <div><small>Treningi</small><b>Poniedziałek i wtorek · 20:00</b></div>
          <div className="vr" aria-hidden="true" />
          <div><small>Zapisy od</small><b>Środa · 00:00</b></div>
        </div>
      </section>

      <section aria-label="Formularz logowania">
        <h2 className="lg-h2">{mode === 'forgot' ? 'Reset hasła' : 'Logowanie'}</h2>
        <form key={mode} className="lg-form" onSubmit={submit}>
          <div className="lg-f">
            <label htmlFor="email">Adres e-mail</label>
            <input id="email" type="email" required autoComplete="email" value={email} placeholder=". . ." onChange={(e) => setEmail(e.target.value)} />
          </div>
          {mode !== 'forgot' && (
            <div className="lg-f">
              <div className="lbl">
                <label htmlFor="pw">Hasło</label>
                <button type="button" onClick={() => setShow(!show)}>{show ? 'Ukryj' : 'Pokaż'}</button>
              </div>
              <input id="pw" type={show ? 'text' : 'password'} required minLength={8} autoComplete="current-password"
                value={pw} placeholder=". . ." onChange={(e) => setPw(e.target.value)} />
            </div>
          )}
          {err && <p className="msg" role="alert">{err}</p>}
          {msg && <p className="msg" role="status">{msg}</p>}
          <button className="btn s" disabled={busy}>
            <span>{label}</span>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </button>
          <div className="lg-sub">
            {mode === 'forgot'
              ? <button type="button" onClick={() => to('login')}>Wróć do logowania</button>
              : <button type="button" onClick={() => to('forgot')}>Nie pamiętasz hasła?</button>}
          </div>
        </form>
      </section>

      <footer className="lg-foot">
        <span>Dostęp tylko dla zaproszonych graczy</span>
        <span>W przypadku problemów z logowaniem skontaktuj się z Wojtkiem.</span>
      </footer>
    </div>
  );
}
