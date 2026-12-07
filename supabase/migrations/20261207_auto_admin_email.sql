-- Automatyczna rola administratora dla konta siwygdpl@gmail.com.
-- Idempotentne: można wkleić w Supabase SQL Editor wiele razy.
-- NIE ZASTOSOWANE w bazie (do wklejenia przez właściciela projektu).
--
-- Jak działa:
--   * trigger na auth.users nadaje profiles.role = 'admin', gdy konto z tym
--     adresem ma potwierdzony e-mail (od razu przy rejestracji, jeśli
--     potwierdzanie jest wyłączone, albo w chwili kliknięcia linku),
--   * nazwa triggera zaczyna się od "on_auth_user_z", więc Postgres uruchamia
--     go po on_auth_user_created (który tworzy wiersz w profiles),
--   * jednorazowy update na końcu nadaje admina, jeśli konto już istnieje.
-- Warunek potwierdzonego e-maila chroni przed tym, żeby ktoś obcy założył
-- konto na ten adres bez dostępu do skrzynki i dostał admina.

create or replace function public.grant_admin_by_email()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  if lower(new.email) = 'siwygdpl@gmail.com'
     and new.email_confirmed_at is not null then
    update public.profiles
       set role = 'admin'
     where id = new.id
       and role is distinct from 'admin';
  end if;
  return new;
end $$;

revoke all on function public.grant_admin_by_email() from public, anon, authenticated;

drop trigger if exists on_auth_user_zz_grant_admin on auth.users;
create trigger on_auth_user_zz_grant_admin
  after insert or update of email, email_confirmed_at on auth.users
  for each row execute function public.grant_admin_by_email();

-- Jednorazowo: konto, które już istnieje.
update public.profiles p
   set role = 'admin'
  from auth.users u
 where u.id = p.id
   and lower(u.email) = 'siwygdpl@gmail.com'
   and u.email_confirmed_at is not null
   and p.role is distinct from 'admin';
