# 0009. Przycisk „Dodaj treningi”

Status: przyjęta (2026-12-06), zmiana w bazie zastosowana, przycisk w aplikacji jeszcze nie

## Context
ADR 0004: treningi dodaje administrator. W bazie jest `generate_sessions`,
dostępna tylko z panelu Supabase, a nie z aplikacji.

## Decision
- Administrator ma w aplikacji przycisk **„Dodaj treningi”**.
- Przy dodawaniu zaznacza, czy dodać **tylko poniedziałki**, **tylko wtorki**
  albo **oba dni**, na najbliższe **4 tygodnie**.
- Przycisk woła `admin_generate_sessions(p_weeks, p_days)`. Funkcja sprawdza
  `is_admin()`, dodaje tylko przyszłe terminy i pomija istniejące (bez duplikatów).
- Godziny i koszt przejmuje z ADR 0002, 0003 i z tabeli `settings`
  (100 zł poniedziałek, 90 zł wtorek).

## Consequences
- `generate_sessions` zostaje tylko dla panelu Supabase.
- Do zrobienia w aplikacji: widok administratora z tym przyciskiem
  (checkboxy Poniedziałek / Wtorek) i komunikat „Dodano N treningów”.
