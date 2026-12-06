-- ADR 0003: zapisy na poniedziałek otwierają się w środę 00:00, na wtorek w czwartek 00:00
-- (oba = dzień treningu minus 5 dni, czas warszawski). ZASTOSOWANE w bazie 2026-12-06.
-- 1) generate_sessions: signup_opens_at = (d - 5) 00:00 zamiast d - (isodow + 4).
-- 2) Istniejące wtorkowe terminy (3 szt., bez zapisów) przestawione na czwartek.
update public.sessions
   set signup_opens_at = ((((starts_at at time zone 'Europe/Warsaw')::date - 5) + time '00:00') at time zone 'Europe/Warsaw')
 where extract(isodow from starts_at at time zone 'Europe/Warsaw') = 2;
-- Pełna definicja funkcji: pg_get_functiondef(public.generate_sessions).
