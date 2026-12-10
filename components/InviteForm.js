'use client';
import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { IconClose, IconCheck } from './Icons';
import { useAuth } from './Shell';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Czy to konto może zapraszać (serwer sprawdza ZAPROSZENIA_ADMIN_EMAIL). Od tego zależy przycisk w nagłówku.
// Pytanie powtarzamy po każdej zmianie tokenu (telefon wznawiany z tła ma często wygasły token z pierwszego
// odczytu), a przy 401 odświeżamy sesję i próbujemy jeszcze raz. Odpowiedź nigdy nie idzie z pamięci podręcznej.
export function useCanInvite() {
  const { session } = useAuth();
  const [allowed, setAllowed] = useState(false);
  const token = session?.access_token;
  useEffect(() => {
    if (!token) return undefined;
    let off = false;
    const ask = (t) => fetch('/api/zaproszenia', { cache: 'no-store', headers: { Authorization: `Bearer ${t}` } }).catch(() => null);
    (async () => {
      let res = await ask(token);
      if (res?.status === 401) {
        const { data } = await supabase.auth.refreshSession();
        if (data?.session?.access_token) res = await ask(data.session.access_token);
      }
      if (!off && res?.ok) setAllowed(true);
    })();
    return () => { off = true; };
  }, [token]);
  return allowed;
}

const MailIcon = () => (
  <svg className="inv-ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></svg>
);
const WarnIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16.5v.01" /></svg>
);

// Panel „Zaproś osobę”: rozwija się pod nagłówkiem zakładki Użytkownicy.
export default function InvitePanel({ open, onClose }) {
  const [mode, setMode] = useState('email'); // 'email' | 'link'
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [link, setLink] = useState('');
  const [copied, setCopied] = useState(false);
  const inputRef = useRef(null);

  const clearResult = () => { setErr(''); setSentTo(''); setLink(''); setCopied(false); };

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => inputRef.current?.focus(), 60);
    return () => clearTimeout(t);
  }, [open]);

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const addr = email.trim();
    clearResult();
    if (!EMAIL.test(addr)) { setErr('Podaj poprawny adres e-mail.'); inputRef.current?.focus(); return; }
    setBusy(true);
    try {
      const { data } = await supabase.auth.getSession();
      const res = await fetch('/api/zaproszenia', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token || ''}` },
        body: JSON.stringify({ email: addr, tryb: mode }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) { setErr(j.error || 'Nie udało się utworzyć zaproszenia.'); return; }
      if (mode === 'link') setLink(j.link || '');
      else setSentTo(addr);
      setEmail('');
    } catch { setErr('Brak połączenia. Spróbuj ponownie.'); }
    finally { setBusy(false); }
  }

  async function copy() {
    try { await navigator.clipboard.writeText(link); setCopied(true); }
    catch { setErr('Nie udało się skopiować. Zaznacz link i skopiuj ręcznie.'); }
  }

  const pick = (m) => { setMode(m); clearResult(); };

  return (
    <div className={`inv-wrap ${open ? 'is-open' : ''}`} id="inv-panel" inert={!open}>
      <div>
        <form className="adm-card inv-panel" onSubmit={submit} noValidate onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }} aria-label="Zaproś osobę">
          <div className="inv-head">
            <h2>Zaproś osobę</h2>
            <button type="button" className="inv-x" onClick={onClose} aria-label="Zamknij"><IconClose /></button>
          </div>
          <div className="inv-seg" role="group" aria-label="Sposób zaproszenia">
            <button type="button" className="adm-filter" aria-pressed={mode === 'email'} onClick={() => pick('email')}>Wyślij e-mailem</button>
            <button type="button" className="adm-filter" aria-pressed={mode === 'link'} onClick={() => pick('link')}>Tylko link</button>
          </div>
          <label className={`inv-field ${err && !link ? 'is-bad' : ''}`} htmlFor="inv-email">
            <MailIcon />
            <input id="inv-email" ref={inputRef} type="email" autoComplete="off" inputMode="email" value={email} placeholder="Adres e-mail osoby" aria-label="Adres e-mail osoby"
              aria-invalid={err ? 'true' : undefined} onChange={(e) => { setEmail(e.target.value); if (err || sentTo || link) clearResult(); }} />
          </label>

          {busy && <div className="inv-res" role="status"><span className="inv-spin" aria-hidden="true" /><span>{mode === 'link' ? 'Tworzę link…' : 'Wysyłam zaproszenie…'}</span></div>}
          {sentTo && <div className="inv-res is-ok" role="status"><IconCheck /><span>Wysłaliśmy zaproszenie na <b>{sentTo}</b>.</span></div>}
          {err && <div className="inv-res" role="alert"><WarnIcon /><span>{err}</span></div>}
          {link && (
            <div className="inv-linkbox" role="status">
              <div className="inv-link">
                <input readOnly value={link} aria-label="Link z zaproszeniem" onFocus={(e) => e.target.select()} />
                <button type="button" className="adm-btn adm-btn-primary" onClick={copy}>{copied ? 'Skopiowano' : 'Kopiuj'}</button>
              </div>
              <p className="adm-muted">Ważny jeden raz. Wyślij go tylko tej osobie.</p>
            </div>
          )}

          <div className="inv-actions">
            <button className="adm-btn adm-btn-primary" disabled={busy}>{mode === 'link' ? 'Utwórz link' : 'Wyślij zaproszenie'}</button>
          </div>
          <p className="adm-muted inv-hint">{mode === 'link' ? 'Nic nie wysyłamy. Kopiujesz link i przekazujesz go sam.' : 'Wiadomość wyjdzie z konta SIATA zapisy.'} Zaproszenie działa jeden raz.</p>
        </form>
      </div>
    </div>
  );
}
