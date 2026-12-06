-- ADR 0002: gracz może się wypisać tylko do zamknięcia zapisów
-- (30 minut przed startem). Potem zmiany robi administrator
-- (admin_remove_signup). Usuwa też oznaczenie "późne" (<6 h).
-- NIE ZASTOSOWANE w bazie: czeka na akceptację właściciela.

create or replace function public.leave_session(p_session uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare s public.sessions; r public.signups; pos int; hrs numeric;
begin
  if auth.uid() is null then raise exception 'Zaloguj się.'; end if;
  select * into s from public.sessions where id = p_session for update;
  if not found then raise exception 'Nie znaleziono terminu.'; end if;
  select * into r from public.signups
    where session_id = p_session and user_id = auth.uid() and left_at is null;
  if not found then raise exception 'Nie jesteś zapisany na ten termin.'; end if;
  if now() > s.signup_closes_at then
    raise exception 'Wypisanie jest już niemożliwe. Skontaktuj się z administratorem.';
  end if;
  select count(*) into pos from public.signups
    where session_id = p_session and left_at is null and signed_at <= r.signed_at;
  hrs := extract(epoch from (s.starts_at - now())) / 3600;
  update public.signups
     set left_at = now(), left_from_main = (pos <= s.max_spots),
         hours_before_left = round(hrs, 2)
   where id = r.id;
  return jsonb_build_object('was_main', pos <= s.max_spots,
                            'hours_before', round(hrs, 1));
end $function$;
