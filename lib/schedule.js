// Wspólne zasady harmonogramu i rozliczeń (widok gracza, profil, panel admina).

export const WARSAW = 'Europe/Warsaw';
export const DURATION_MIN = 90; // domyślnie 90 minut (20:00–21:30); konkretny trening może mieć sessions.duration_min

export function weekdayKey(iso) {
  return new Intl.DateTimeFormat('en-US', { timeZone: WARSAW, weekday: 'long' }).format(new Date(iso)).toLowerCase();
}

export function endsAt(item) {
  return new Date(new Date(item.starts_at).getTime() + (item.duration_min || DURATION_MIN) * 60000);
}

export function isEnded(item, now = new Date()) {
  return endsAt(item) <= now;
}

/* Stan zapisów jednego treningu: jedno źródło dla widoku gracza i panelu admina.
   cancelled = odwołany, ended = skończył się, soon = zapisy jeszcze nie ruszyły (signup_opens_at),
   open = trwają, closed = zamknięte (po signup_closes_at albo status różny od open). */
export function signupState(session, now = new Date()) {
  if (session.status === 'cancelled') return 'cancelled';
  if (isEnded(session, now)) return 'ended';
  if (session.status !== 'open') return 'closed';
  if (new Date(session.signup_opens_at) > now) return 'soon';
  if (new Date(session.signup_closes_at) > now) return 'open';
  return 'closed';
}

/* Który trening danego dnia tygodnia pokazać graczowi (lista posortowana rosnąco).
   - Zakończony trening zostaje w widoku do chwili, gdy ruszą zapisy na następny
     (poniedziałek: środa 00:00, wtorek: czwartek 00:00, wg signup_opens_at z bazy).
   - Wtedy karta jest wygaszona, z plakietką „Zakończony” i odliczaniem.
   - Odwołany następny trening pokazujemy od razu: na jego zapisy nikt nie czeka,
     więc odliczanie do nich wprowadzałoby w błąd.
   - Odwołany trening po swojej dacie zostaje w widoku tak jak zakończony
     (z odliczaniem do zapisów na kolejny termin), zamiast powrotu do starszej karty. */
export function pickForDay(list, now = new Date()) {
  const upcoming = list.filter((s) => !isEnded(s, now));
  const past = list.filter((s) => isEnded(s, now));
  const next = upcoming[0] || null;
  const last = past[past.length - 1] || null;
  const opened = (s) => new Date(s.signup_opens_at) <= now;
  // after = najbliższy nieodwołany termin po odwołanym (karta odwołana pokazuje go i odlicza do jego zapisów)
  if (next?.status === 'cancelled') {
    const after = upcoming.slice(1).find((s) => s.status !== 'cancelled') || null;
    if (after && opened(after)) return { item: after, ended: false, opensAt: null, after: null };
    return { item: next, ended: false, opensAt: null, after };
  }
  if (next && (opened(next) || !last)) return { item: next, ended: false, opensAt: null, after: null };
  if (last) return { item: last, ended: true, opensAt: next?.signup_opens_at || null, after: next };
  return null;
}

/* Rozliczenie jednego treningu (ADR 0006, zmiana z 8 grudnia 2026):
   - obecni z listy głównej dzielą cały koszt: koszt / liczba obecnych,
   - nieobecny (zapisał się i nie przyszedł) ma zaległość taką, jaką płaciłby
     przy pełnym składzie: koszt / liczba osób na liście głównej,
   - rezerwa nie płaci. Kwoty zaokrąglamy do grosza. */
export function round2(value) {
  return Math.round(value * 100) / 100;
}

export function billing(cost, main) {
  const present = main.filter((r) => !r.absent);
  const absent = main.filter((r) => r.absent);
  const c = cost == null ? 0 : Number(cost);
  const perPerson = present.length ? round2(c / present.length) : 0;
  const absentShare = main.length ? round2(c / main.length) : 0;
  return { present, absent, perPerson, absentShare, amountOf: (r) => (r.absent ? absentShare : perPerson) };
}

export function money(value) {
  return `${round2(value).toFixed(2).replace('.', ',')} zł`;
}

/* Odliczanie „HH:mm:ss” (powyżej 48 h z dniami: „3 d 04:12:09”). */
export function countdown(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const s = total % 60, m = Math.floor(total / 60) % 60, hAll = Math.floor(total / 3600);
  const pad = (n) => String(n).padStart(2, '0');
  if (hAll >= 48) return `${Math.floor(hAll / 24)} d ${pad(hAll % 24)}:${pad(m)}:${pad(s)}`;
  return `${pad(hAll)}:${pad(m)}:${pad(s)}`;
}

/* Poniedziałek tygodnia (wg czasu warszawskiego) jako „RRRR-MM-DD”. */
export function weekKey(date) {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: WARSAW, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(date));
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

/* Seria: ile tygodni z rzędu z co najmniej jednym rozegranym treningiem (ADR 0017).
   all = wszystkie treningi (id, starts_at, status), mine = treningi z zapisem gracza (onMain, me).
   Tydzień bez gry nie przerywa serii, gdy: wszystko odwołane, tydzień jeszcze trwa
   albo gracz został tylko na rezerwie. */
export function streakWeeks(all, mine, now = new Date()) {
  const byId = new Map(mine.map((t) => [t.id, t]));
  const current = weekKey(now);
  const weeks = new Map();
  for (const s of all) {
    if (s.status === 'cancelled') continue;
    const key = weekKey(s.starts_at);
    if (key > current) continue;
    if (!weeks.has(key)) weeks.set(key, []);
    weeks.get(key).push(s);
  }
  const streak = [];
  for (const key of [...weeks.keys()].sort().reverse()) {
    const rows = weeks.get(key).map((s) => ({ ended: isEnded(s, now), my: byId.get(s.id) }));
    if (rows.some((r) => r.ended && r.my?.onMain && !r.my.me?.absent)) { streak.push(key); continue; }
    if (rows.some((r) => !r.ended)) continue;
    const absent = rows.some((r) => r.my?.onMain && r.my.me?.absent);
    if (!absent && rows.some((r) => r.my && !r.my.onMain)) continue;
    break;
  }
  return streak;
}

/* Ostatnie `count` tygodni do siatki w oknie gracza: dla każdego, czy rozegrał
   poniedziałek i wtorek. before = tydzień sprzed pierwszego treningu w aplikacji. */
export function recentWeeks(all, mine, now = new Date(), count = 8) {
  const byId = new Map(mine.map((t) => [t.id, t]));
  const first = all.reduce((min, s) => { const k = weekKey(s.starts_at); return !min || k < min ? k : min; }, '');
  const inStreak = new Set(streakWeeks(all, mine, now));
  const monday = new Date(`${weekKey(now)}T00:00:00Z`);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(monday);
    d.setUTCDate(d.getUTCDate() - 7 * (count - 1 - i));
    const key = d.toISOString().slice(0, 10);
    const days = ['monday', 'tuesday'].map((day) => all.some((s) => {
      const my = byId.get(s.id);
      return weekKey(s.starts_at) === key && weekdayKey(s.starts_at) === day && s.status !== 'cancelled'
        && isEnded(s, now) && !!my?.onMain && !my.me?.absent;
    }));
    return { key, days, before: !first || key < first, streak: inStreak.has(key) };
  });
}
