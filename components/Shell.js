'use client';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { IconCalendar, IconUser, IconShield, IconCrown } from './Icons';
import { supabase } from '../lib/supabase';
import Background from './Background';
import Diag, { DIAG_KEY } from './Diag';
import useSwipeNav from '../lib/useSwipeNav';

const Ctx = createContext({ session: undefined, profile: null, reloadProfile: () => {} });
export const useAuth = () => useContext(Ctx);

const NAV = [
  { href: '/', label: 'Treningi', Icon: IconCalendar },
  { href: '/profil', label: 'Profil', Icon: IconUser },
  { href: '/admin', label: 'Panel Admina', Icon: IconShield, admin: true },
];

export default function Shell({ children }) {
  const [session, setSession] = useState(undefined); // undefined = ładowanie, null = niezalogowany
  const [profile, setProfile] = useState(null);
  const path = usePathname();
  const router = useRouter();

  useEffect(() => {
    // supabase-js ponawia zdarzenie z nowym obiektem sesji przy odświeżeniu tokenu i powrocie na kartę.
    // Dla tej samej osoby zostawiamy poprzedni obiekt, żeby nie odpalać od nowa pobierania profilu i listy treningów.
    const keep = (next) => setSession((prev) => (prev && next && prev.user?.id === next.user?.id && prev.user?.updated_at === next.user?.updated_at ? prev : next));
    supabase.auth.getSession().then(({ data }) => keep(data.session));
    const { data } = supabase.auth.onAuthStateChange((e, s) => {
      // Tylko link z maila „Resetuj hasło” wysyła to zdarzenie. /reset pokazuje formularz wyłącznie po nim.
      if (e === 'PASSWORD_RECOVERY') sessionStorage.setItem('siata-recovery', '1');
      keep(s);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user?.id;
  const reloadProfile = useCallback(async () => {
    if (!userId) return setProfile(null);
    const { data } = await supabase.from('profiles').select('*').eq('id', userId).single();
    setProfile(data);
  }, [userId]);

  useEffect(() => { reloadProfile(); }, [reloadProfile]);

  // Panel pomiarowy płynności: włącza go ?diag w adresie, zostaje do końca karty.
  const [diag, setDiag] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(location.search).has('diag')) sessionStorage.setItem(DIAG_KEY, '1');
    setDiag(sessionStorage.getItem(DIAG_KEY) === '1');
  }, []);

  // Zapamiętany motyw (jasny/ciemny)
  useEffect(() => {
    const t = localStorage.getItem('siata-theme');
    if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
  }, []);

  // Osoba z zaproszenia ma sesję od razu po kliknięciu linku. Dopóki nie ustawi hasła, widzi tylko /zaproszenie.
  const mustFinish = !!session?.user?.invited_at && !session.user.user_metadata?.haslo_ustawione;
  useEffect(() => { if (mustFinish && path !== '/zaproszenie') router.replace('/zaproszenie'); }, [mustFinish, path, router]);
  const bare = mustFinish || path === '/zaproszenie';

  const isAdmin = profile?.role === 'admin' && !profile.blocked;
  // Przesunięcie palcem między zakładkami z nawigacji. Zapamiętujemy cel i kierunek,
  // żeby tylko nowy ekran (key={path}) dostał klasę i wjechał z właściwej strony (motion.css).
  const navHrefs = NAV.filter((item) => !item.admin || profile?.role === 'admin').map((item) => item.href);
  const [swipe, setSwipe] = useState(null);
  useSwipeNav({
    enabled: !!profile && !profile.blocked && !bare,
    hrefs: navHrefs,
    path,
    go: (href, dir) => { setSwipe({ href, dir }); router.push(href); },
  });
  useEffect(() => { setSwipe((s) => (s && s.href !== path ? null : s)); }, [path]);
  const swipeCls = swipe?.href === path ? (swipe.dir > 0 ? ' swipe-next' : ' swipe-prev') : '';

  const ini = (profile?.nick || '?').split(/\s+/).map((s) => s[0]).slice(0, 2).join('').toUpperCase();

  return (
    <Ctx.Provider value={{ session, profile, reloadProfile }}>
      <Background />
      <div id="grain" aria-hidden="true" />
      {diag && <Diag onClose={() => { sessionStorage.removeItem(DIAG_KEY); setDiag(false); }} />}
      <div className="wrap">
        <header className="top">
          <Link href="/" className="logo">SIATA</Link>
          {profile && !profile.blocked && !bare && (
            <nav className="mainnav" aria-label="Nawigacja">
              {NAV.filter((item) => !item.admin || profile.role === 'admin').map(({ href, label, Icon }) => (
                <Link key={href} href={href} className={path === href ? 'on' : ''} aria-current={path === href ? 'page' : undefined} title={label}>
                  <Icon /><span className="nav-label"><span>{label}</span></span>
                </Link>
              ))}
            </nav>
          )}
          {profile && !bare && (
            <div className="row">
              <span className="avt-wrap">
                <Link href="/profil" className={`avt ${profile.avatar_url ? 'has-img' : ''}`} aria-label={`Profil: ${profile.nick}${isAdmin ? ' (administrator)' : ''}`} title={isAdmin ? 'Profil · administrator' : 'Profil'}>{profile.avatar_url ? <img src={profile.avatar_url} alt="" width="40" height="40" referrerPolicy="no-referrer" /> : ini}</Link>
                {isAdmin && <IconCrown className="avt-crown" />}
              </span>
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
          <main className="app-main"><div key={path} className={`page-in${swipeCls}`}>{children}</div></main>
        )}
      </div>
    </Ctx.Provider>
  );
}
