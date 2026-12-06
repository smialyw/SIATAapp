-- ADR 0013: lokalizacja treningu (adres sali), edytowalna przez administratora
-- (polityka sessions_admin_update). ZASTOSOWANE w bazie 2026-12-06.
alter table public.sessions add column if not exists location text;
grant update (location) on public.sessions to authenticated;
