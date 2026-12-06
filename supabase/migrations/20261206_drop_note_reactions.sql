-- ADR 0015: rezygnacja z reakcji emoji. Usuwa pustą, nieużywaną tabelę.
drop table if exists public.note_reactions;
