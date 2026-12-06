'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { IconCalendar, IconUser, IconShield } from './Icons';
import { supabase } from '../lib/supabase';

const Ctx = createContext({ session: undefined, profile: null, reloadProfile: () => {} });
export const useAuth = () => useContext(Ctx);

export default function Shell({ children }) {
  const [session, setSession] = useState(undefined); // undefined = ładowanie, null = niezalogowany
  const [profile, setProfile] = useState(null);
  const canvas = useRef(null);
  const path = usePathname();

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

  // Tło: powolne, rozmyte plamy kolorów (szanuje prefers-reduced-motion)
  useEffect(() => {
    const c = canvas.current, x = c.getContext('2d');
    const rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w, h, t = 0, raf;
    const size = () => { w = c.width = innerWidth; h = c.height = innerHeight; };
    size(); addEventListener('resize', size);
    const draw = () => {
      const dk = document.documentElement.dataset.theme === 'dark';
      x.fillStyle = dk ? '#162A2C' : '#FEFCF6'; x.fillRect(0, 0, w, h);
      const R = Math.max(w, h);
      const b = dk
        ? [['rgba(94,108,88,.42)', .28 + Math.sin(t * .45) * .05, .3 + Math.cos(t * .35) * .06, .48], ['rgba(214,224,226,.16)', .72 + Math.cos(t * .38) * .05, .36 + Math.sin(t * .42) * .06, .4]]
        : [['rgba(244,239,230,.95)', .3 + Math.sin(t * .45) * .05, .3, .5], ['rgba(214,224,226,.7)', .72, .5 + Math.sin(t * .42) * .06, .42]];
      b.forEach(([col, px, py, r]) => {
        const g = x.createRadialGradient(px * w, py * h, 0, px * w, py * h, r * R);
        g.addColorStop(0, col); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)'));
        x.fillStyle = g; x.fillRect(0, 0, w, h);
      });
      t += .0023;
      if (!rm) raf = requestAnimationFrame(draw);
    };
    draw();
    const redraw = () => { if (rm) draw(); };
    addEventListener('siata-theme', redraw);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', size); removeEventListener('siata-theme', redraw); };
  }, []);

  const ini = (profile?.nick || '?').split(/\s+/).map((s) => s[0]).slice(0, 2).join('').toUpperCase();

  return (
    <Ctx.Provider value={{ session, profile, reloadProfile }}>
      <canvas id="bg" ref={canvas} aria-hidden="true" />
      <div id="grain" aria-hidden="true" />
      <div className="wrap">
        <header className="top">
          <Link href="/" className="logo">SIATA</Link>
          {profile && !profile.blocked && (
            <nav className="mainnav" aria-label="Nawigacja" style={{ '--cols': profile.role === 'admin' ? 3 : 2 }}>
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
          <main className="app-main">{children}</main>
        )}
      </div>
    </Ctx.Provider>
  );
}
