-- ADR 0019: rolę admina nadaje i odbiera tylko konto właściciela (e-mail z ZAPROSZENIA_ADMIN_EMAIL na Vercelu).
-- Sprawdzenie e-maila robi serwer (app/api/uprawnienia/route.js); baza pozwala zmienić rolę
-- wyłącznie kluczem serwisowym, więc zwykły admin nie zrobi tego z przeglądarki.

create or replace function public.owner_set_role(p_user uuid, p_role text, p_by uuid)
returns text
language plpgsql
security definer
set search_path to ''
as $$
declare v_nick text;
begin
  if p_role not in ('user', 'admin') then raise exception 'Nieznana rola.'; end if;
  if p_by is null then raise exception 'Brak uprawnień.'; end if;
  if p_user = p_by then raise exception 'Nie możesz zmienić własnej roli.'; end if;
  update public.profiles set role = p_role where id = p_user returning nick into v_nick;
  if not found then raise exception 'Gracz nie ma profilu.'; end if;
  return v_nick;
end $$;

revoke all on function public.owner_set_role(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.owner_set_role(uuid, text, uuid) to service_role;

-- Stara funkcja pozwalała każdemu adminowi nadawać rolę z przeglądarki. Aplikacja jej nie używa.
revoke execute on function public.admin_set_role(uuid, text) from public, anon, authenticated;

-- Cofnięcie:
--   grant execute on function public.admin_set_role(uuid, text) to authenticated;
--   drop function public.owner_set_role(uuid, text, uuid);
