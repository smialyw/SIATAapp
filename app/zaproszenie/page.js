'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../components/Shell';
import { supabase } from '../../lib/supabase';
import '../login/login.css';
import './zaproszenie.css';

// Ekran dla osoby, która kliknęła link z zaproszenia: wybiera nazwę
// użytkownika i ustawia hasło. Link logowania Supabase tworzy sesję,
// więc tu wystarczy zaktualizować nick (profiles) i hasło (auth).

const MAP = {
  'New password should be different from the old password.': 'Wybierz hasło inne niż dotychczasowe.',
  'Password is known to be weak and easy to guess, please choose a different one.': 'To hasło jest zbyt łatwe do odgadnięcia. Wybierz inne.',
};

const Arrow = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
);
const Tick = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
);

export default function Zaproszenie() {
  const { session, profile } = useAuth();
  const router = useRouter();
  const [nick, setNick] = useState('');
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const [nickErr, setNickErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const finishing = useRef(false); // zmiana hasła odświeża sesję przed setDone; nie przekierowuj wtedy na /

  // Trigger w bazie nadaje nick na podstawie adresu e-mail; zostaje jako podpowiedź do zmiany.
  useEffect(() => { if (profile?.nick) setNick((n) => n || profile.nick); }, [profile]);

  // Tylko konto z zaproszenia, które nie ustawiło jeszcze hasła. Pozostali zalogowani wracają na stronę główną.
  const mustFinish = !!session?.user?.invited_at && !session.user.user_metadata?.haslo_ustawione;
  useEffect(() => {
    if (session && !mustFinish && !done && !finishing.current) router.replace('/');
  }, [session, mustFinish, done, router]);

  const nickLen = nick.trim().length;
  const nickOk = nickLen >= 2 && nickLen <= 30;
  const pwOk = pw.length >= 8;

  async function submit(e) {
    e.preventDefault(); setErr(''); setNickErr('');
    if (!nickOk || !pwOk || busy) return;
    setBusy(true);
    const n = nick.trim();
    if (n !== profile?.nick) {
      const { data: free } = await supabase.rpc('nick_available', { p_nick: n });
      if (free === false) { setBusy(false); return setNickErr('Ta nazwa jest już zajęta. Dodaj inicjał albo wybierz inną.'); }
      const { error } = await supabase.from('profiles').update({ nick: n }).eq('id', session.user.id);
      if (error) { setBusy(false); return setErr('Nie udało się zapisać nazwy użytkownika. Spróbuj ponownie.'); }
    }
    finishing.current = true;
    const { error } = await supabase.auth.updateUser({ password: pw, data: { haslo_ustawione: true } });
    setBusy(false);
    if (error) { finishing.current = false; return setErr(MAP[error.message] || error.message); }
    setDone(true);
    setTimeout(() => router.push('/'), 2200);
  }

  if (session === undefined || (session && !mustFinish && !done && !finishing.current)) {
    return (
      <div className="iv iv-solo">
        <section className="iv-in" aria-busy="true">
          <h2 className="iv-h2">Sprawdzam zaproszenie…</h2>
          <p className="iv-sub">To zajmie chwilę.</p>
          <div className="iv-skel" aria-hidden="true"><i style={{ width: '60%' }} /><i /><i /><i style={{ width: '40%' }} /></div>
        </section>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="iv iv-solo">
        <section className="iv-in">
          <h1 className="iv-h1">Zaproszenie już nie działa.</h1>
          <p className="lg-lead">Link jest jednorazowy i wygasa po pewnym czasie. Poproś admina o nowe zaproszenie. Jeśli konto już masz, po prostu się zaloguj.</p>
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
          <h1 className="iv-h1">Konto gotowe, {nick.trim()}.</h1>
          <p className="lg-lead">Za chwilę przeniesiemy Cię na listę treningów.</p>
          <Link className="btn t iv-cta" href="/"><span>Przejdź do treningów</span><Arrow /></Link>
        </section>
      </div>
    );
  }

  return (
    <div className="lg iv">
      <section className="iv-in">
        <h1 className="hero">Dołącz do gierki.</h1>
        <p className="lg-lead">Wybierz nazwę użytkownika i hasło. Pod tą nazwą zobaczą Cię inni na listach zapisanych.</p>
        <div className="lg-facts">
          <div><small>Treningi</small><b>Poniedziałek i wtorek · 20:00</b></div>
          <div className="vr" aria-hidden="true" />
          <div><small>Zapisy od</small><b>Środa · 00:00</b></div>
        </div>
      </section>

      <section className="iv-in iv-d1" aria-label="Zakładanie konta">
        <h2 className="iv-h2">Załóż konto</h2>
        <p className="iv-sub">Zostały dwie rzeczy.</p>
        <div className="iv-acct">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></svg>
          <div><small>Konto dla</small><b>{session.user.email}</b></div>
        </div>
        <form className="lg-form" onSubmit={submit} noValidate>
          <div className="lg-f">
            <label htmlFor="iv-nick">Nazwa użytkownika</label>
            <input id="iv-nick" value={nick} maxLength={30} autoComplete="nickname" placeholder="np. Anna K." aria-describedby={nickErr ? 'iv-nick-err' : undefined}
              onChange={(e) => { setNick(e.target.value); setNickErr(''); }} />
            {nickErr && <p className="msg" id="iv-nick-err" role="alert">{nickErr}</p>}
          </div>
          <div className="lg-f">
            <div className="lbl">
              <label htmlFor="iv-pw">Hasło</label>
              <button type="button" onClick={() => setShow(!show)}>{show ? 'Ukryj' : 'Pokaż'}</button>
            </div>
            <input id="iv-pw" type={show ? 'text' : 'password'} autoComplete="new-password" placeholder="min. 8 znaków" value={pw}
              aria-describedby="iv-pw-hint" onChange={(e) => setPw(e.target.value)} />
            <p className={`iv-hint ${pwOk ? 'ok' : ''}`} id="iv-pw-hint"><Tick /><span>Co najmniej 8 znaków</span></p>
          </div>
          {err && <p className="msg" role="alert">{err}</p>}
          <button className="btn s" disabled={!nickOk || !pwOk || busy}>
            <span>{busy ? 'Zakładam konto…' : 'Załóż konto'}</span>
            <Arrow />
          </button>
          <div className="lg-sub">
            <span className="tv">Masz już konto?</span>
            <Link href="/login">Zaloguj się</Link>
          </div>
        </form>
      </section>
    </div>
  );
}
