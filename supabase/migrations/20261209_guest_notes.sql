-- Notatki admina o gościach. Gość nie ma własnego rekordu (guest_name jest tekstem w signups),
-- więc notatka jest przypięta do znormalizowanej nazwy (małe litery, pojedyncze spacje).
create table if not exists public.guest_notes (
  name_key text primary key,
  guest_name text not null,
  note text,
  updated_by uuid default auth.uid(),
  updated_at timestamptz not null default now()
);
alter table public.guest_notes enable row level security;
create policy guest_notes_admin_all on public.guest_notes
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
grant select, insert, update, delete on public.guest_notes to authenticated;
