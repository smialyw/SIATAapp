# 0012. Zablokowane konto

Status: przyjęta (2026-12-06), zmiana w bazie zastosowana

## Context
ADR 0010: administrator blokuje gracza po adresie e-mail. Dziś blokada
(`profiles.blocked`) tylko uniemożliwia zapis przez `sign_up`; zablokowany gracz
nadal może się zalogować i oglądać listy.

## Decision
- Zablokowany gracz **nie widzi** treningów ani list zapisanych osób
  i **nie może się zapisać**.
- Po zalogowaniu widzi tylko okno z prośbą o **kontakt z administratorem**.
- Może się zalogować, żeby zobaczyć to okno (nie wyłączamy logowania w Supabase).

## Consequences
- Baza: nowa funkcja `is_blocked()` i zawężone polityki odczytu `sessions`,
  `signups`, `profiles` (migracja `20261206_blocked_users_no_read.sql`).
  Własny profil zostaje widoczny, żeby aplikacja wiedziała o blokadzie.
- Aplikacja: gdy `profile.blocked`, zamiast listy pokazuje okno blokady.
- Zablokowanie **automatycznie wypisuje** gracza ze wszystkich treningów, które
  jeszcze się nie zaczęły. Pierwsza osoba z rezerwy awansuje jak przy zwykłym
  wypisaniu (ADR 0001). Minione treningi, obecność i rozliczenia zostają bez
  zmian. Odblokowanie nie przywraca zapisów. Decyzja właściciela z 2026-12-07,
  zastępuje wcześniejsze ręczne usuwanie (ADR 0013).
- Wypisanie jest oznaczone `removed_by_admin = true`, bez `hours_before_left`,
  więc nie liczy się jako późne wypisanie gracza. Realizuje to wyzwalacz na
  `profiles` (migracja `20261207_block_removes_future_signups.sql`), wspólny
  dla obu funkcji blokady.
