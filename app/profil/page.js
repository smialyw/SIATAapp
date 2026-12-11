'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { flushSync } from 'react-dom';
import { IconPencil, IconShield } from '../../components/Icons';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../components/Shell';
import AvatarCropper from '../../components/AvatarCropper';
import ProfileTrainings, { ProfileStats } from '../../components/ProfileTrainings';
import { useMyTrainings } from '../../lib/trainings';
import { usePresence } from '../../lib/usePresence';
import { loadAvatar, removeAvatar, renderAvatar, uploadAvatarBlob } from '../../lib/avatar';
import './profil.css';

const IC = { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round', focusable: false };
const MoonIcon = () => <svg {...IC}><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" /></svg>;
const SunIcon = () => <svg {...IC}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" /></svg>;

export default function Profil() {
  const { session, profile, reloadProfile } = useAuth();
  const fileInput = useRef(null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState('');
  const [cropBitmap, setCropBitmap] = useState(null);
  const [cropShown, cropClosing] = usePresence(cropBitmap);
  const router = useRouter();
  const [theme, setTheme] = useState('dark');
  const trainings = useMyTrainings(session?.user.id);

  useEffect(() => { if (session === null) router.replace('/login'); }, [session, router]);
  useEffect(() => { setTheme((localStorage.getItem('siata-theme') || document.documentElement.dataset.theme) === 'light' ? 'light' : 'dark'); }, []);

  const pick = (t) => {
    if (t === theme) return;
    const apply = () => {
      document.documentElement.dataset.theme = t;
      localStorage.setItem('siata-theme', t);
      flushSync(() => setTheme(t));
      dispatchEvent(new Event('siata-theme'));
    };
    // Płynne przejście między motywami (View Transitions: przenikanie 420 ms, ease-in-out).
    // Bez wsparcia przeglądarki albo przy ograniczonym ruchu motyw zmienia się od razu.
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return apply();
    document.startViewTransition(apply);
  };

  async function onFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setAvatarError('');
    try { setCropBitmap(await loadAvatar(file)); }
    catch (e) { setAvatarError(e.message); }
  }

  function closeCrop() { cropBitmap?.close?.(); setCropBitmap(null); }

  async function saveCrop(zoom, off) {
    setAvatarBusy(true); setAvatarError('');
    try {
      const blob = await renderAvatar(cropBitmap, zoom, off[0], off[1]);
      await uploadAvatarBlob(session.user.id, blob);
      await reloadProfile();
      closeCrop();
    } catch (e) { setAvatarError(e.message); closeCrop(); }
    setAvatarBusy(false);
  }

  async function onRemove() {
    setAvatarBusy(true); setAvatarError('');
    try { await removeAvatar(session.user.id); await reloadProfile(); }
    catch (e) { setAvatarError(e.message); }
    setAvatarBusy(false);
  }

  if (!session || !profile) return null;
  const ini = (profile.nick || '?').split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toUpperCase();
  const admin = profile.role === 'admin';
  return (
    <section className="profil">
      {/* Lewa kolumna: dane zawodnika (Stitch: Profil — karta zawodnika) i statystyki */}
      <div className="profil-left">
      <article className="profil-card profil-id" aria-label="Dane zawodnika">
        <div className="profil-who">
          <div className="profil-avatar-wrap">
            <span className={`profil-avatar ${profile.avatar_url ? 'has-img' : ''}`} aria-hidden="true">{profile.avatar_url ? <img src={profile.avatar_url} alt="" width="64" height="64" referrerPolicy="no-referrer" /> : ini}</span>
            <button type="button" className="profil-edit" onClick={() => fileInput.current?.click()} disabled={avatarBusy} aria-label="Zmień zdjęcie profilowe" title="Zmień zdjęcie profilowe"><IconPencil /></button>
            <input ref={fileInput} type="file" accept=".jpg,.jpeg,.png,image/jpeg,image/png" onChange={onFile} hidden />
          </div>
          <div className="profil-names">
            <h1>{profile.nick}</h1>
            <span className="profil-mail">{session.user.email}</span>
          </div>
        </div>
        {(avatarBusy || avatarError || profile.avatar_url) && (
          <div className="profil-avatar-msg" role={avatarError ? 'alert' : 'status'}>
            {avatarBusy ? 'Zapisywanie zdjęcia…' : avatarError || <button type="button" className="profil-link" onClick={onRemove}>Usuń zdjęcie</button>}
          </div>
        )}
        {admin && (
          <div className="profil-badges">
            <span className="profil-badge is-admin"><IconShield />Admin grupy</span>
          </div>
        )}
        <ProfileStats data={trainings} inline />
        <div className="profil-foot">
          <button type="button" className="profil-logout" onClick={() => supabase.auth.signOut()}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>
            <span>wyloguj się</span>
          </button>
        </div>
      </article>
      </div>

      {/* Prawa kolumna: moje treningi, płatności, preferencje */}
      <div className="profil-side">
        <ProfileTrainings userId={session.user.id} data={trainings} />
        <div className="profil-group">
          <h2>preferencje</h2>
          <div className="profil-card profil-pref">
            <div className="profil-pref-text">
              <span>Wygląd aplikacji</span>
              <small>{theme === 'light' ? 'Jasny — Szałwia' : 'Ciemny — Szałwia'}</small>
            </div>
            <button type="button" role="switch" aria-checked={theme === 'dark'} aria-label="Motyw ciemny" className="theme-toggle" data-on={theme} onClick={() => pick(theme === 'dark' ? 'light' : 'dark')}>
              <span className="theme-toggle-ico" aria-hidden="true"><MoonIcon /></span>
              <span className="theme-toggle-ico" aria-hidden="true"><SunIcon /></span>
              <span className="theme-toggle-knob" aria-hidden="true">{theme === 'dark' ? <MoonIcon /> : <SunIcon />}</span>
            </button>
          </div>
        </div>
      </div>
      {cropShown && <AvatarCropper bitmap={cropShown} closing={cropClosing} busy={avatarBusy} onCancel={closeCrop} onSave={saveCrop} />}
    </section>
  );
}
