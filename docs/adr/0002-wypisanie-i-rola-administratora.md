# 0002. Termin wypisania i ręczne zmiany przez administratora

Status: przyjęta (2026-12-06), jedno pytanie otwarte

## Context
Zapisy mają okno (`signup_opens_at` … `signup_closes_at`) i status
(`open` / `closed` / `cancelled`). Trzeba ustalić, do kiedy gracz może się
wypisać i kto może zmieniać listę, gdy trening jest zamknięty.

## Decision
- Gracz może się wypisać najpóźniej **30 minut przed startem treningu**.
- Gdy trening jest **zamknięty**, tylko **administratorzy** mogą ręcznie
  zmieniać listę główną i rezerwową (dopisywać, usuwać, przesuwać osoby).

## Consequences
- Limit 30 minut musi pilnować baza (RLS albo funkcja SQL), bo aplikacja działa
  w całości w przeglądarce i sam przycisk niczego nie zabezpiecza.
- Pojawia się rola **administratora**. Frontend jej dziś nie zna, więc trzeba
  ustalić, gdzie jest zapisana (na przykład kolumna w `profiles`).
- Otwarte: czy „zamknięty” oznacza status `closed`, czy także minięcie
  `signup_closes_at`, i czy wypisanie jest możliwe między zamknięciem zapisów
  a granicą 30 minut.
