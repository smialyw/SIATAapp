'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

// Sekcja admina: zaproszenie jednorazowe (e-mail albo link do wysłania ręcznie).
export default function InviteForm() {
  const [allowed, setAllowed] = useState(false);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [link, setLink] = useState('');
  const [copied, setCopied] = useState(false);

  // Sekcję widzi tylko konto, któremu serwer pozwala zapraszać (ZAPROSZENIA_ADMIN_EMAIL).
  useEffect(() => {
    let off = false;
    (async () => {
      const { data } = await supabase.auth.getSession();
      const res = await fetch('/api/zaproszenia', { headers: { Authorization: `Bearer ${data.session?.access_token || ''}` } }).catch(() => null);
      if (!off && res?.ok) setAllowed(true);
    })();
    return () => { off = true; };
  }, []);

  async function send(tryb) {
    setErr(''); setInfo(''); setLink(''); setCopied(false); setBusy(true);
    try {
      const { data } = await supabase.auth.getSession();
      const res = await fetch('/api/zaproszenia', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token || ''}` },
        body: JSON.stringify({ email, tryb }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) { setErr(j.error || 'Nie udało się utworzyć zaproszenia.'); return; }
      if (tryb === 'link') setLink(j.link || '');
      else setInfo(`Wysłaliśmy zaproszenie na ${email.trim()}.`);
      setEmail('');
    } catch { setErr('Brak połączenia. Spróbuj ponownie.'); }
    finally { setBusy(false); }
  }

  async function copy() {
    try { await navigator.clipboard.writeText(link); setCopied(true); } catch { setErr('Nie udało się skopiować. Zaznacz link i skopiuj ręcznie.'); }
  }

  if (!allowed) return null;

  return (
    <section className="adm-invite" aria-labelledby="inv-h">
      <h2 id="inv-h">Zaproś osobę</h2>
      <p className="adm-muted">Link działa jeden raz i wygasa po czasie ustawionym w Supabase. Nowe konto powstaje dopiero po jego użyciu.</p>
      <form className="adm-invite-form" onSubmit={(e) => { e.preventDefault(); send('email'); }}>
        <label htmlFor="inv-email" className="adm-muted">Adres e-mail</label>
        <input id="inv-email" type="email" required autoComplete="off" value={email} placeholder="email@gmail.com" onChange={(e) => setEmail(e.target.value)} />
        <div className="adm-invite-actions">
          <button className="adm-btn" disabled={busy || !email}>Wyślij zaproszenie</button>
          <button type="button" className="adm-btn" disabled={busy || !email} onClick={() => send('link')}>Utwórz link</button>
        </div>
      </form>
      {err && <div className="adm-msg" role="alert">{err}</div>}
      {info && <div className="adm-msg" role="status">{info}</div>}
      {link && (
        <div className="adm-invite-link" role="status">
          <input readOnly value={link} aria-label="Link z zaproszeniem" onFocus={(e) => e.target.select()} />
          <button type="button" className="adm-btn" onClick={copy}>{copied ? 'Skopiowano' : 'Kopiuj'}</button>
        </div>
      )}
    </section>
  );
}
