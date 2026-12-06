# 0005. Limity miejsc i koszt treningu

Status: przyjęta (2026-12-06), jedno pytanie otwarte

## Context
Tabela `sessions` ma `max_spots` i `cost`. Rezerwa nie miała limitu, a znaczenie
kosztu nie było znane.

## Decision
- Lista główna ma zawsze **12 miejsc**.
- Lista rezerwowa ma najwyżej **5 miejsc**. Gdy główna i rezerwa są pełne
  (17 osób), kolejny zapis jest odrzucany.
- `cost` to **koszt całego treningu** (np. 100 zł), ustalany osobno dla każdego
  dnia (poniedziałek i wtorek mogą mieć różne kwoty).
- Koszt dzieli się na **liczbę obecnych graczy**.

## Consequences
- `max_spots` = 12 na stałe. Formularz administratora (ADR 0004) nie musi o nie pytać.
- Limit rezerwy (5) musi sprawdzać baza przy zapisie, razem z oknem zapisów.
- Przycisk „Dołącz do rezerwy” powinien zniknąć albo zmienić się w „Brak miejsc”,
  gdy rezerwa jest pełna.
- Otwarte: kto liczy się jako „obecny” i gdzie aplikacja pokazuje kwotę na osobę.
