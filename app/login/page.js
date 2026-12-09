'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '../../lib/supabase';
import './login.css';

const MAP = {
  'Invalid login credentials': 'Nieprawidłowy e-mail lub hasło.',
  'Email not confirmed': 'Najpierw potwierdź adres e-mail (link w wiadomości).',
  'Signups not allowed for this instance': 'Konto można założyć tylko z zaproszenia od admina.',
};

export default function Login() {
  const router = useRouter();
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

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

  return (
    <div className="lg">
      <section>
        <span className="lg-eyebrow">Twoja grupa treningowa</span>
        <h1 className="hero">Zapraszamy na gierkę.</h1>
        <p className="lg-lead">„Nikt nie chce wiedzieć, co tam było między nami, ale ja nie chcę zapomnieć lata. Śmialiśmy się razem tak pijani.”</p><span className="sm tv" style={{ display: 'block', marginTop: 8 }}>— Sentino "Lato"</span>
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
            <input id="email" type="email" required autoComplete="email" value={email} placeholder="email@gmail.com" onChange={(e) => setEmail(e.target.value)} />
          </div>
          {mode !== 'forgot' && (
            <div className="lg-f">
              <div className="lbl">
                <label htmlFor="pw">Hasło</label>
                <button type="button" onClick={() => setShow(!show)}>{show ? 'Ukryj' : 'Pokaż'}</button>
              </div>
              <input id="pw" type={show ? 'text' : 'password'} required minLength={8} autoComplete="current-password"
                value={pw} placeholder="min. 8 znaków" onChange={(e) => setPw(e.target.value)} />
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
            <span className="tv">Sala B · 20:00–21:30</span>
          </div>
        </form>
      </section>

      <footer className="lg-foot">
        <span>Konto założysz tylko z zaproszenia od admina</span>
        <span>Poniedziałek &amp; Wtorek</span>
      </footer>
    </div>
  );
}
