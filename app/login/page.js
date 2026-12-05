'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '../../lib/supabase';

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
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault(); setErr(''); setMsg(''); setBusy(true);
    const origin = location.origin;
    let error;
    if (mode === 'login') {
      ({ error } = await supabase.auth.signInWithPassword({ email, password: pw }));
      if (!error) return router.push('/');
    } else if (mode === 'register') {
      if (nick.trim().length < 2 || nick.trim().length > 30) { setErr('Nick musi mieć od 2 do 30 znaków.'); return setBusy(false); }
      ({ error } = await supabase.auth.signUp({ email, password: pw, options: { data: { nick: nick.trim() }, emailRedirectTo: origin } }));
      if (!error) setMsg('Wysłaliśmy wiadomość z linkiem. Kliknij go, aby potwierdzić adres e-mail, a potem się zaloguj.');
    } else {
      ({ error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: origin + '/reset' }));
      if (!error) setMsg('Jeśli konto istnieje, wysłaliśmy link do ustawienia nowego hasła.');
    }
    if (error) setErr(MAP[error.message] || error.message);
    setBusy(false);
  }

  return (
    <section className="card narrow">
      <h1 style={{ fontSize: 22, lineHeight: '28px' }}>{mode === 'forgot' ? 'Reset hasła' : 'Konto i logowanie'}</h1>
      {mode !== 'forgot' && (
        <div className="seg">
          <button className={mode === 'login' ? 'on' : ''} onClick={() => setMode('login')}>Logowanie</button>
          <button className={mode === 'register' ? 'on' : ''} onClick={() => setMode('register')}>Rejestracja</button>
        </div>
      )}
      <form onSubmit={submit}>
        {mode === 'register' && (
          <input className="field" placeholder="Nick widoczny na liście" value={nick} maxLength={30}
            onChange={(e) => setNick(e.target.value)} aria-label="Nick" />
        )}
        <input className="field" type="email" required placeholder="Adres e-mail" value={email}
          onChange={(e) => setEmail(e.target.value)} aria-label="Adres e-mail" />
        {mode !== 'forgot' && (
          <input className="field" type="password" required minLength={8} placeholder="Hasło (min. 8 znaków)" value={pw}
            onChange={(e) => setPw(e.target.value)} aria-label="Hasło" />
        )}
        {err && <p className="msg">{err}</p>}
        {msg && <p className="msg">{msg}</p>}
        <button className="btn s" disabled={busy}>
          {mode === 'login' ? 'Zaloguj się' : mode === 'register' ? 'Utwórz konto' : 'Wyślij link'}
        </button>
      </form>
      {mode === 'forgot'
        ? <button className="link" onClick={() => setMode('login')}>Wróć do logowania</button>
        : <button className="link" onClick={() => setMode('forgot')}>Nie pamiętasz hasła?</button>}
    </section>
  );
}
