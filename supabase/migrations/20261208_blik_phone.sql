-- Numer do BLIK (sekcja „Moje płatności” w profilu, pole z ołówkiem w „Zarządzaj treningami”).
-- settings czyta i zmienia tylko administrator (polityka settings_admin), więc gracze
-- dostają numer przez funkcję blik_phone(). Zablokowani go nie widzą (ADR 0012).
alter table public.settings add column if not exists blik_phone text;

create or replace function public.blik_phone()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select s.blik_phone from public.settings s
  where not public.is_blocked()
  order by s.id
  limit 1;
$$;

revoke all on function public.blik_phone() from public, anon;
grant execute on function public.blik_phone() to authenticated;
