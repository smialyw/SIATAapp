'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../components/Shell';
import './profil.css';

export default function Profil() {
  const { session, profile } = useAuth();
  const router = useRouter();
  const [theme, setTheme] = useState('dark');

  useEffect(() => { if (session === null) router.replace('/login'); }, [session, router]);
  useEffect(() => { setTheme(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'); }, []);

  const pick = (t) => {
    document.documentElement.dataset.theme = t;
    localStorage.setItem('siata-theme', t);
    setTheme(t);
    dispatchEvent(new Event('siata-theme'));
  };

  if (!session || !profile) return null;
  return (
    <section className="profil">
      <Link href="/" className="chip">← treningi</Link>
      <article className="card profil-card">
        <p className="tv sm" style={{ letterSpacing: '.14em' }}>PROFIL</p>
        <h2>{profile.nick}</h2>
        <p className="tv">{session.user.email}</p>
      </article>
      <article className="card profil-card">
        <p className="tv sm" style={{ letterSpacing: '.14em' }}>WYGLĄD</p>
        <div className="seg" role="radiogroup" aria-label="Motyw">
          <button type="button" role="radio" aria-checked={theme === 'light'} className={theme === 'light' ? 'on' : ''} onClick={() => pick('light')}>Jasny</button>
          <button type="button" role="radio" aria-checked={theme === 'dark'} className={theme === 'dark' ? 'on' : ''} onClick={() => pick('dark')}>Ciemny</button>
        </div>
      </article>
      <button type="button" className="btn g" onClick={() => supabase.auth.signOut()}>Wyloguj się</button>
    </section>
  );
}
