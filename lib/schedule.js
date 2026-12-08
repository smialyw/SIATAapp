// Wspólne zasady harmonogramu i rozliczeń (widok gracza, profil, panel admina).

export const WARSAW = 'Europe/Warsaw';
export const DURATION_MIN = 90; // trening trwa 90 minut (20:00–21:30)

export function weekdayKey(iso) {
  return new Intl.DateTimeFormat('en-US', { timeZone: WARSAW, weekday: 'long' }).format(new Date(iso)).toLowerCase();
}

export function endsAt(item) {
  return new Date(new Date(item.starts_at).getTime() + DURATION_MIN * 60000);
}

export function isEnded(item, now = new Date()) {
  return endsAt(item) <= now;
}

/* Który trening danego dnia tygodnia pokazać graczowi (lista posortowana rosnąco).
   - Zakończony trening zostaje w widoku do chwili, gdy ruszą zapisy na następny
     (poniedziałek: środa 00:00, wtorek: czwartek 00:00, wg signup_opens_at z bazy).
   - Wtedy karta jest wygaszona, z plakietką „Zakończony” i odliczaniem.
   - Odwołany trening po swojej dacie nie zostaje w widoku. */
export function pickForDay(list, now = new Date()) {
  const upcoming = list.filter((s) => !isEnded(s, now));
  const ended = list.filter((s) => isEnded(s, now) && s.status !== 'cancelled');
  const next = upcoming[0] || null;
  const last = ended[ended.length - 1] || null;
  if (next && (new Date(next.signup_opens_at) <= now || !last)) return { item: next, ended: false, opensAt: null };
  if (last) return { item: last, ended: true, opensAt: next?.signup_opens_at || null };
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
