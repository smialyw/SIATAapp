-- ADR 0005: lista rezerwowa ma najwyżej 5 miejsc (12 + 5 = 17 zapisów).
-- ZASTOSOWANE w bazie 2026-12-06 (za zgodą właściciela).

create or replace function public.sign_up(p_session uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare s public.sessions; uid uuid := auth.uid(); sid uuid; pos int; active int;
begin
  if uid is null then raise exception 'Zaloguj się, aby się zapisać.'; end if;
  if exists (select 1 from public.profiles where id = uid and blocked) then
    raise exception 'To konto jest zablokowane.'; end if;
  select * into s from public.sessions where id = p_session for update;
  if not found then raise exception 'Nie znaleziono terminu.'; end if;
  if s.status <> 'open' then raise exception 'Zapisy na ten termin są wstrzymane.'; end if;
  if now() < s.signup_opens_at then raise exception 'Zapisy jeszcze się nie otworzyły.'; end if;
  if now() > s.signup_closes_at then raise exception 'Zapisy na ten termin są już zamknięte.'; end if;
  if exists (select 1 from public.signups
             where session_id = p_session and user_id = uid and left_at is null) then
    raise exception 'Jesteś już zapisany na ten termin.'; end if;
  select count(*) into active from public.signups
    where session_id = p_session and left_at is null;
  if active >= s.max_spots + 5 then
    raise exception 'Brak miejsc - lista rezerwowych jest pełna.'; end if;
  insert into public.signups (session_id, user_id, signed_at)
    values (p_session, uid, clock_timestamp()) returning id into sid;
  select count(*) into pos from public.signups
    where session_id = p_session and left_at is null
      and signed_at <= (select signed_at from public.signups where id = sid);
  return jsonb_build_object('position', pos, 'reserve', pos > s.max_spots);
end $function$;
