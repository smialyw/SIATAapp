-- ADR 0015: reakcje emoji na informacji o treningu (notatce administratora).
-- ZASTOSOWANE w bazie 2026-12-06. Funkcja wstrzymana: interfejs wycofany, tabela pusta.
--
-- Reakcja jest przypięta do konkretnego terminu (sessions.id). Notatka jest
-- kopiowana do każdego terminu przy tworzeniu treningów, więc każdy termin ma
-- własne reakcje; usunięcie terminu usuwa jego reakcje (on delete cascade).
-- Jeden użytkownik może dać ten sam emoji tylko raz (klucz główny), ale może
-- dać kilka różnych emoji.

create table if not exists public.note_reactions (
  session_id uuid not null references public.sessions(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  emoji text not null check (emoji in ('👍', '❤️', '😂', '😮', '🔥', '🏐')),
  created_at timestamptz not null default now(),
  primary key (session_id, user_id, emoji)
);

create index if not exists note_reactions_session_idx on public.note_reactions (session_id);

alter table public.note_reactions enable row level security;

revoke all on public.note_reactions from anon, authenticated, public;
grant select, insert, delete on public.note_reactions to authenticated;
grant all on public.note_reactions to service_role;

-- Odczyt: każdy zalogowany, niezablokowany użytkownik (jak sessions / signups).
create policy note_reactions_read on public.note_reactions
  for select to authenticated
  using (not public.is_blocked());

-- Dodanie: tylko własna reakcja, konto niezablokowane, termin istniejący.
create policy note_reactions_insert_own on public.note_reactions
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and not public.is_blocked()
    and exists (select 1 from public.sessions s where s.id = session_id)
  );

-- Cofnięcie: tylko własna reakcja (zablokowany też nie zmienia niczego).
create policy note_reactions_delete_own on public.note_reactions
  for delete to authenticated
  using (user_id = auth.uid() and not public.is_blocked());

-- Brak polityki UPDATE: zmiana reakcji = usunięcie i dodanie nowej.
