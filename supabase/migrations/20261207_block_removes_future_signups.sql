-- ADR 0012: zablokowanie gracza automatycznie wypisuje go z treningów,
-- które jeszcze się nie zaczęły (starts_at > now()). Pierwsza osoba z rezerwy
-- awansuje sama, bo listy są liczone z aktywnych zapisów (ADR 0001).
-- Minione treningi, obecność i rozliczenia zostają bez zmian.
-- Działa dla obu ścieżek blokady (admin_set_blocked i admin_set_blocked_by_email),
-- bo to wyzwalacz na profiles. Odblokowanie nie przywraca zapisów.
-- Wypisanie oznaczone jako removed_by_admin = true, bez hours_before_left,
-- żeby nie liczyło się do statystyk późnych wypisań gracza.

create or replace function public.profiles_block_removes_signups()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if new.blocked and not coalesce(old.blocked, false) then
    update public.signups g
       set left_at = now(),
           removed_by_admin = true,
           left_from_main = (
             select count(*) from public.signups o
              where o.session_id = g.session_id and o.left_at is null
                and o.signed_at <= g.signed_at
           ) <= s.max_spots
      from public.sessions s
     where s.id = g.session_id
       and g.user_id = new.id
       and g.left_at is null
       and s.starts_at > now();
  end if;
  return new;
end $function$;

revoke all on function public.profiles_block_removes_signups() from public, anon, authenticated;

drop trigger if exists profiles_block_removes_signups on public.profiles;
create trigger profiles_block_removes_signups
  after update of blocked on public.profiles
  for each row execute function public.profiles_block_removes_signups();
