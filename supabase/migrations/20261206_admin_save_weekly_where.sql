-- Naprawa błędu „UPDATE requires a WHERE clause” przy zapisie szablonu tygodnia
-- w panelu admina. Supabase (pg_safeupdate) odrzuca UPDATE bez WHERE; tabela
-- settings ma jeden wiersz, więc „where true” nie zmienia działania.
create or replace function public.admin_save_weekly(p_day integer, p_cost numeric, p_location text, p_note text)
 returns integer
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare n int;
begin
  if not public.is_admin() then raise exception 'Brak uprawnień.'; end if;
  if p_day not in (1, 2) then raise exception 'Wybierz poniedziałek albo wtorek.'; end if;
  if p_cost is not null and p_cost < 0 then raise exception 'Koszt musi być liczbą od zera.'; end if;
  if p_day = 1 then
    update public.settings set cost_mon = coalesce(p_cost, cost_mon), location_mon = nullif(trim(p_location), ''), note_mon = nullif(trim(p_note), '') where true;
  else
    update public.settings set cost_tue = coalesce(p_cost, cost_tue), location_tue = nullif(trim(p_location), ''), note_tue = nullif(trim(p_note), '') where true;
  end if;
  update public.sessions
     set cost = coalesce(p_cost, cost), location = nullif(trim(p_location), ''), note = nullif(trim(p_note), '')
   where starts_at > now()
     and extract(isodow from starts_at at time zone 'Europe/Warsaw')::int = p_day;
  get diagnostics n = row_count;
  return n;
end $function$;
