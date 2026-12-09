-- Zastosowane ręcznie w Supabase (9.12.2026).
-- Czas trwania treningu jest per termin (domyślnie 90 min), a godziny jednego terminu
-- admin zmienia przez funkcję (bezpośredni UPDATE starts_at / signup_closes_at jest zablokowany grantami).
alter table public.sessions add column if not exists duration_min integer not null default 90 check (duration_min between 15 and 360);

create or replace function public.admin_set_session_times(p_session uuid, p_starts timestamptz, p_closes timestamptz, p_duration integer)
 returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then raise exception 'Brak uprawnień.'; end if;
  if p_closes >= p_starts then raise exception 'Zamknięcie zapisów musi być przed startem.'; end if;
  if p_duration < 15 or p_duration > 360 then raise exception 'Nieprawidłowy czas trwania.'; end if;
  update public.sessions set starts_at = p_starts, signup_closes_at = p_closes, duration_min = p_duration where id = p_session;
end $$;
