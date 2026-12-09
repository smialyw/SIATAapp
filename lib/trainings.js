'use client';
// Treningi i statystyki jednego gracza: profil (własne) i okno gracza (cudze).
import { useEffect, useState } from 'react';
import { supabase } from './supabase';
import { billing, isEnded, streakWeeks } from './schedule';

/* Wszystkie treningi (bez składów) — potrzebne do serii: tydzień bez zapisu też się liczy. */
let calendarCache = null; // wspólny dla wszystkich okien: ~1000 wierszy nie jest pobierane przy każdym otwarciu
function loadCalendar() {
  if (calendarCache && Date.now() - calendarCache.at < 120000) return calendarCache.promise;
  const promise = fetchCalendar();
  calendarCache = { at: Date.now(), promise };
  promise.catch(() => { if (calendarCache?.promise === promise) calendarCache = null; });
  return promise;
}
async function fetchCalendar() {
  const { data, error } = await supabase.from('sessions').select('id, starts_at, status, duration_min')
    .order('starts_at', { ascending: false }).limit(1000);
  if (error) throw error;
  return data || [];
}

/* Pobiera treningi, na które gracz jest zapisany (aktywne zapisy), wszystkie zapisy
   tych treningów (pozycja na liście, skład, rozliczenie) i nicki graczy. */
async function loadMine(userId) {
  const { data: mine, error } = await supabase.from('signups').select('session_id')
    .eq('user_id', userId).is('left_at', null);
  if (error) throw error;
  const ids = [...new Set((mine || []).map((r) => r.session_id))];
  if (!ids.length) return [];

  const sessions = [];
  const signups = [];
  for (let i = 0; i < ids.length; i += 50) {
    const chunk = ids.slice(i, i + 50); // 50 × (12 + 5) mieści się w limicie 1000 wierszy
    const { data: s, error: e1 } = await supabase.from('sessions')
      .select('id, starts_at, max_spots, cost, status, location, duration_min').in('id', chunk);
    if (e1) throw e1;
    sessions.push(...(s || []));
    const { data: r, error: e2 } = await supabase.from('signups')
      .select('id, session_id, user_id, guest_name, signed_at, absent, paid')
      .in('session_id', chunk).is('left_at', null)
      .order('signed_at', { ascending: true }).order('id', { ascending: true });
    if (e2) throw e2;
    signups.push(...(r || []));
  }

  const userIds = [...new Set(signups.map((r) => r.user_id).filter(Boolean))];
  let nicks = {};
  let avatars = {};
  for (let i = 0; i < userIds.length; i += 100) {
    const { data } = await supabase.from('profiles').select('id, nick, avatar_url').in('id', userIds.slice(i, i + 100));
    for (const p of data || []) { nicks[p.id] = p.nick; avatars[p.id] = p.avatar_url; }
  }

  const bySession = {};
  for (const r of signups) (bySession[r.session_id] ||= []).push({ ...r, name: r.guest_name || nicks[r.user_id] || 'Użytkownik', avatar_url: avatars[r.user_id] || null });

  return sessions.map((s) => {
    const rows = bySession[s.id] || [];
    const limit = s.max_spots ?? 12;
    const main = rows.slice(0, limit);
    const reserve = rows.slice(limit);
    const index = rows.findIndex((r) => r.user_id === userId);
    const me = rows[index] || null;
    const onMain = index > -1 && index < limit;
    const bill = billing(s.cost, main);
    return {
      ...s, main, reserve, me, onMain,
      position: onMain ? index + 1 : index - limit + 1,
      amount: me && onMain ? bill.amountOf(me) : 0,
    };
  }).sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
}

/* Dane gracza: treningi z jego zapisem i kalendarz wszystkich treningów. */
const mineCache = new Map(); // userId -> { at, promise }: tylko dla okna gracza (cache: true)
function loadMineCached(userId) {
  const hit = mineCache.get(userId);
  if (hit && Date.now() - hit.at < 60000) return hit.promise;
  const promise = loadMine(userId);
  mineCache.set(userId, { at: Date.now(), promise });
  promise.catch(() => { if (mineCache.get(userId)?.promise === promise) mineCache.delete(userId); });
  return promise;
}

// settle: ile ms od wywołania najwcześniej pokazać wynik (okno gracza czeka na koniec animacji wejścia).
// cache: true = ponowne otwarcie tego samego gracza w ciągu minuty nie pyta bazy (własny profil zawsze świeży).
export function useMyTrainings(userId, settle = 0, cache = false) {
  const [data, setData] = useState({ items: null, calendar: [], error: '' });
  useEffect(() => {
    if (!userId) return undefined;
    let alive = true;
    let timer;
    const started = performance.now();
    const show = (next) => {
      const wait = Math.max(0, settle - (performance.now() - started));
      timer = setTimeout(() => { if (alive) setData(next); }, wait);
    };
    Promise.all([cache ? loadMineCached(userId) : loadMine(userId), loadCalendar()])
      .then(([items, calendar]) => show({ items, calendar, error: '' }))
      .catch((e) => show({ items: [], calendar: [], error: e.message || 'Nie udało się pobrać treningów.' }));
    return () => { alive = false; clearTimeout(timer); };
  }, [userId, settle, cache]);
  return data;
}

/* Polska odmiana po liczbie: 1 tydzień, 2–4 tygodnie, 0 i 5+ tygodni (12–14 też). */
export const plural = (n, one, few, many) => {
  if (n === 1) return one;
  const last = n % 10, two = n % 100;
  return last >= 2 && last <= 4 && (two < 12 || two > 14) ? few : many;
};

/* Trzy liczby z ADR 0017. */
export function playerStats({ items, calendar, error }, now = new Date()) {
  const onMain = (items || []).filter((t) => isEnded(t, now) && t.status !== 'cancelled' && t.onMain);
  return {
    ready: !!items && !error,
    played: onMain.filter((t) => !t.me?.absent).length,
    spent: onMain.filter((t) => t.me?.paid).reduce((sum, t) => sum + t.amount, 0),
    streak: streakWeeks(calendar, items || [], now).length,
  };
}
