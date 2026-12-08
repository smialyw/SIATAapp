'use client';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { IconCalendar, IconUser, IconShield } from './Icons';
import { supabase } from '../lib/supabase';
import Background from './Background';
import { useIndicator } from '../lib/useIndicator';

const Ctx = createContext({ session: undefined, profile: null, reloadProfile: () => {} });
export const useAuth = () => useContext(Ctx);

export default function Shell({ children }) {
  const [session, setSession] = useState(undefined); // undefined = ładowanie, null = niezalogowany
  const [profile, setProfile] = useState(null);
  const path = usePathname();
  const navRef = useIndicator(`${path}|${profile ? profile.role || 1 : 0}|${profile?.blocked ? 1 : 0}`);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const reloadProfile = useCallback(async () => {
    if (!session) return setProfile(null);
    const { data } = await supabase.from('profiles').select('*').eq('id', session.user.id).single();
    setProfile(data);
  }, [session]);

  useEffect(() => { reloadProfile(); }, [reloadProfile]);

  // Zapamiętany motyw (jasny/ciemny)
  useEffect(() => {
    const t = localStorage.getItem('siata-theme');
    if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
  }, []);

  const ini = (profile?.nick || '?').split(/\s+/).map((s) => s[0]).slice(0, 2).join('').toUpperCase();

  return (
    <Ctx.Provider value={{ session, profile, reloadProfile }}>
      <Background />
      <div id="grain" aria-hidden="true" />
      <div className="wrap">
        <header className="top">
          <Link href="/" className="logo">SIATA</Link>
          {profile && !profile.blocked && (
            <nav ref={navRef} className="mainnav" aria-label="Nawigacja" style={{ '--cols': profile.role === 'admin' ? 3 : 2 }}>
              <span className="ind" aria-hidden="true" />
              <Link href="/" className={path === '/' ? 'on' : ''} aria-current={path === '/' ? 'page' : undefined}><IconCalendar />Treningi</Link>
              <Link href="/profil" className={path === '/profil' ? 'on' : ''} aria-current={path === '/profil' ? 'page' : undefined}><IconUser />Profil</Link>
              {profile.role === 'admin' && <Link href="/admin" className={path === '/admin' ? 'on' : ''} aria-current={path === '/admin' ? 'page' : undefined}><IconShield />Panel Admina</Link>}
            </nav>
          )}
          {profile && (
            <div className="row">
              {profile.role === 'admin' && !profile.blocked && <span className="chip mode">TRYB: ADMIN</span>}
              <Link href="/profil" className={`avt ${profile.avatar_url ? 'has-img' : ''}`} aria-label={`Profil: ${profile.nick}`} title="Profil">{profile.avatar_url ? <img src={profile.avatar_url} alt="" width="40" height="40" referrerPolicy="no-referrer" /> : ini}</Link>
            </div>
          )}
        </header>
        {profile?.blocked ? (
          <main className="app-main">
            <section className="card blocked-card" role="alertdialog" aria-labelledby="blocked-title" aria-describedby="blocked-text">
              <p className="tv sm" style={{ letterSpacing: ".14em" }}>KONTO ZABLOKOWANE</p>
              <h2 id="blocked-title">Dostęp wstrzymany</h2>
              <p id="blocked-text" className="tv">Twoje konto zostało zablokowane przez administratora. Skontaktuj się z administratorem, aby je odblokować.</p>
              <button className="btn g" type="button" onClick={() => supabase.auth.signOut()}>Wyloguj się</button>
            </section>
          </main>
        ) : (
          <main className="app-main"><div key={path} className="page-in">{children}</div></main>
        )}
      </div>
    </Ctx.Provider>
  );
}
