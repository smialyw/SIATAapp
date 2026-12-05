'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '../../lib/supabase';
import './login.css';

const MAP = {
  'Invalid login credentials': 'Nieprawidłowy e-mail lub hasło.',
  'Email not confirmed': 'Najpierw potwierdź adres e-mail (link w wiadomości).',
  'User already registered': 'Konto z tym adresem już istnieje. Zaloguj się.',
};

export default function Login() {
  const router = useRouter();
  const [mode, setMode] = useState('login');
  const [nick, setNick] = useState('');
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
    } else if (mode === 'register') {
      if (nick.trim().length < 2 || nick.trim().length > 30) { setErr('Nick musi mieć od 2 do 30 znaków.'); return setBusy(false); }
      const { data: free } = await supabase.rpc('nick_available', { p_nick: nick });
      if (free === false) { setErr('Ten nick jest już zajęty. Wybierz inny.'); return setBusy(false); }
      const res = await supabase.auth.signUp({ email, password: pw, options: { data: { nick: nick.trim() }, emailRedirectTo: origin } });
      error = res.error;
      if (!error && res.data.user?.identities?.length === 0) {
        setErr('Konto z tym adresem e-mail już istnieje. Zaloguj się albo zresetuj hasło.'); return setBusy(false);
      }
      if (!error) setMsg('Wysłaliśmy wiadomość z linkiem. Kliknij go, aby potwierdzić adres e-mail, a potem się zaloguj.');
    } else {
      ({ error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: origin + '/reset' }));
      if (!error) setMsg('Jeśli konto istnieje, wysłaliśmy link do ustawienia nowego hasła.');
    }
    if (error) setErr(MAP[error.message] || error.message);
    setBusy(false);
  }

  const label = mode === 'login' ? 'Zaloguj się' : mode === 'register' ? 'Załóż konto' : 'Wyślij link';

  return (
    <div className="lg">
      <section>
        <span className="lg-eyebrow">Twoja grupa treningowa</span>
        <h1 className="hero">Wbijaj na parkiet.</h1>
        <p className="lg-lead">Szybkie zapisy na poniedziałki i wtorki, automatyczna lista rezerwowa oraz goście w jednym miejscu.</p>
        <div className="lg-facts">
          <div><small>Treningi</small><b>Pon i wt · 20:00</b></div>
          <div className="vr" aria-hidden="true" />
          <div><small>Zapisy od</small><b>Środa · 00:00</b></div>
        </div>
      </section>

      <section aria-label="Formularz logowania">
        {mode === 'forgot' ? (
          <h2 className="lg-h2">Reset hasła</h2>
        ) : (
          <div className="lg-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'on' : ''} onClick={() => to('login')}>Logowanie</button>
            <button type="button" role="tab" aria-selected={mode === 'register'} className={mode === 'register' ? 'on' : ''} onClick={() => to('register')}>Rejestracja</button>
          </div>
        )}
        <form onSubmit={submit}>
          {mode === 'register' && (
            <div className="lg-f">
              <label htmlFor="nick">Imię i nazwisko lub ksywka</label>
              <input id="nick" value={nick} maxLength={30} placeholder="np. Michał K." onChange={(e) => setNick(e.target.value)} />
            </div>
          )}
          <div className="lg-f">
            <label htmlFor="email">Adres e-mail</label>
            <input id="email" type="email" required autoComplete="email" value={email} placeholder="michal@ekipa.pl" onChange={(e) => setEmail(e.target.value)} />
          </div>
          {mode !== 'forgot' && (
            <div className="lg-f">
              <div className="lbl">
                <label htmlFor="pw">Hasło</label>
                <button type="button" onClick={() => setShow(!show)}>{show ? 'Ukryj' : 'Pokaż'}</button>
              </div>
              <input id="pw" type={show ? 'text' : 'password'} required minLength={8} autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={pw} placeholder="min. 8 znaków" onChange={(e) => setPw(e.target.value)} />
            </div>
          )}
          {err && <p className="msg" role="alert">{err}</p>}
          {msg && <p className="msg" role="status">{msg}</p>}
          <button className="btn s" disabled={busy}>
            {label}
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </button>
          <div className="lg-sub">
            {mode === 'forgot'
              ? <button type="button" onClick={() => to('login')}>Wróć do logowania</button>
              : <button type="button" onClick={() => to('forgot')}>Nie pamiętasz hasła?</button>}
            <span className="tv">Sala B · 20:00–21:30</span>
          </div>
        </form>
        <div className="lg-foot"><span>Aplikacja tylko dla członków grupy</span><span>Poniedziałek &amp; wtorek</span></div>
      </section>
    </div>
  );
}
