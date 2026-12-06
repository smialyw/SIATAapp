'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { IconShield } from '../../components/Icons';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../components/Shell';
import './profil.css';

export default function Profil() {
  const { session, profile } = useAuth();
  const router = useRouter();
  const [theme, setTheme] = useState('dark');

  useEffect(() => { if (session === null) router.replace('/login'); }, [session, router]);
  useEffect(() => { setTheme((localStorage.getItem('siata-theme') || document.documentElement.dataset.theme) === 'light' ? 'light' : 'dark'); }, []);

  const pick = (t) => {
    document.documentElement.dataset.theme = t;
    localStorage.setItem('siata-theme', t);
    setTheme(t);
    dispatchEvent(new Event('siata-theme'));
  };

  if (!session || !profile) return null;
  const ini = (profile.nick || '?').split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toUpperCase();
  const admin = profile.role === 'admin';
  return (
    <section className="profil">
      {/* Lewa kolumna: dane zawodnika (Stitch: Profil — karta zawodnika) */}
      <article className="profil-card profil-id" aria-label="Dane zawodnika">
        <div className="profil-who">
          <span className="profil-avatar" aria-hidden="true">{ini}</span>
          <div className="profil-names">
            <h1>{profile.nick}</h1>
            <span className="profil-mail">{session.user.email}</span>
          </div>
        </div>
        {admin && (
          <div className="profil-badges">
            <span className="profil-badge is-admin"><IconShield />Admin grupy</span>
          </div>
        )}
        <div className="profil-foot">
          <button type="button" className="profil-logout" onClick={() => supabase.auth.signOut()}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>
            <span>wyloguj się</span>
          </button>
        </div>
      </article>

      {/* Prawa kolumna: preferencje */}
      <div className="profil-side">
        <div className="profil-group">
          <h2>preferencje</h2>
          <div className="profil-card profil-pref">
            <div className="profil-pref-text">
              <span>Wygląd aplikacji</span>
              <small>{theme === 'light' ? 'Jasny — Szałwia' : 'Ciemny — Szałwia'}</small>
            </div>
            <button type="button" className="profil-theme" onClick={() => pick(theme === 'light' ? 'dark' : 'light')} aria-label={`Przełącz motyw na ${theme === 'light' ? 'ciemny' : 'jasny'}`}>Ciemny / Jasny</button>
          </div>
        </div>
      </div>
    </section>
  );
}
