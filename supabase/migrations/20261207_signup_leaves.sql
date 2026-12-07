-- Log wypisów (lista „Ostatnio wypisani” w panelu admina i licznik
-- „Wypisał się: N razy” w statystykach gracza).
-- NIE ZASTOSOWANE: czeka na zgodę właściciela („zastosuj”).
--
-- Każde wypisanie zostawia wiersz w public.signup_leaves. Wiersz dodaje
-- trigger na public.signups, gdy left_at zmienia się z NULL na wartość.
-- Dzięki temu łapie oba miejsca, które wypisują:
--   * leave_session(p_session)  – gracz wypisuje się sam,
--   * admin_remove_signup(p_signup) – administrator usuwa zapis
--     (wtedy removed_by_admin = true),
-- i nie trzeba zmieniać treści tych funkcji. Czytać log może tylko
-- administrator (is_admin()); nikt nie zapisuje do niego bezpośrednio.

create table if not exists public.signup_leaves (
  id               uuid primary key default gen_random_uuid(),
  signup_id        uuid not null references public.signups(id) on delete cascade,
  session_id       uuid not null references public.sessions(id) on delete cascade,
  user_id          uuid references public.profiles(id) on delete set null,
  guest_name       text,
  left_at          timestamptz not null,
  was_main         boolean not null,
  minutes_before   integer,
  removed_by_admin boolean not null default false
);

create index if not exists signup_leaves_session_idx on public.signup_leaves (session_id, left_at desc);
create index if not exists signup_leaves_user_idx on public.signup_leaves (user_id);

alter table public.signup_leaves enable row level security;

drop policy if exists signup_leaves_admin_read on public.signup_leaves;
create policy signup_leaves_admin_read on public.signup_leaves
  for select to authenticated using (public.is_admin());

revoke all on public.signup_leaves from anon;
revoke insert, update, delete on public.signup_leaves from authenticated;
grant select on public.signup_leaves to authenticated;

create or replace function public.log_signup_leave()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare starts timestamptz;
begin
  select starts_at into starts from public.sessions where id = new.session_id;
  insert into public.signup_leaves
    (signup_id, session_id, user_id, guest_name, left_at, was_main, minutes_before, removed_by_admin)
  values
    (new.id, new.session_id, new.user_id, new.guest_name, new.left_at,
     coalesce(new.left_from_main, false),
     round(extract(epoch from (starts - new.left_at)) / 60)::int,
     coalesce(new.removed_by_admin, false));
  return new;
end $function$;

revoke all on function public.log_signup_leave() from public, anon, authenticated;

drop trigger if exists signups_log_leave on public.signups;
create trigger signups_log_leave
  after update of left_at on public.signups
  for each row
  when (old.left_at is null and new.left_at is not null)
  execute function public.log_signup_leave();

-- Wypisy sprzed tej migracji (z kolumn left_at / left_from_main /
-- hours_before_left w signups), żeby log i liczniki nie startowały od zera.
insert into public.signup_leaves
  (signup_id, session_id, user_id, guest_name, left_at, was_main, minutes_before, removed_by_admin)
select su.id, su.session_id, su.user_id, su.guest_name, su.left_at,
       coalesce(su.left_from_main, false),
       round(extract(epoch from (se.starts_at - su.left_at)) / 60)::int,
       coalesce(su.removed_by_admin, false)
from public.signups su
join public.sessions se on se.id = su.session_id
where su.left_at is not null
  and not exists (select 1 from public.signup_leaves l where l.signup_id = su.id);
