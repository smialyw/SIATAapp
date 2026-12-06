-- ADR 0012: zablokowany gracz nie widzi list treningów ani zapisanych osób
-- i nie może się zapisać (sign_up już to blokuje). W aplikacji widzi tylko okno
-- „Skontaktuj się z administratorem”.
-- NIE ZASTOSOWANE w bazie: czeka na akceptację właściciela.

create or replace function public.is_blocked()
returns boolean
language sql
stable security definer
set search_path to 'public'
as $function$
  select coalesce((select blocked from public.profiles where id = auth.uid()), false);
$function$;

revoke all on function public.is_blocked() from public, anon;
grant execute on function public.is_blocked() to authenticated;

drop policy if exists sessions_read on public.sessions;
create policy sessions_read on public.sessions
  for select to authenticated using (not public.is_blocked());

drop policy if exists signups_read on public.signups;
create policy signups_read on public.signups
  for select to authenticated using (not public.is_blocked());

-- Własny profil zostaje widoczny (aplikacja musi wiedzieć, że konto jest zablokowane),
-- cudzych profili (ksywek) zablokowany już nie widzi.
drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles
  for select to authenticated using (id = auth.uid() or not public.is_blocked());
