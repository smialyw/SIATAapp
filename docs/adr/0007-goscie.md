# 0007. Goście

Status: przyjęta (2026-12-06)

## Context
`signups` ma `guest_name` i `added_by_nick`, ale nie było ustalone, kto może
dopisać gościa ani gdzie gość trafia na liście.

## Decision
- Gościa może dopisać **tylko administrator**. Zwykli gracze nie dopisują gości.
- Administrator nie ma **limitu gości**.
- Gość trafia na **pierwsze wolne miejsce**: na listę główną, jeśli jest
  miejsce, w przeciwnym razie na rezerwę. Czyli ustawia się w kolejce według
  chwili dopisania, jak każdy zapis.
- Gość płaci tak samo jak inni (ADR 0006).

## Consequences
- Przycisk „Dodaj gościa” widzi tylko administrator. Baza (RLS) musi pozwalać
  na wiersz z `guest_name` tylko administratorowi.
- `added_by_nick` wskazuje zawsze administratora.
- Brak limitu gości nie znosi limitu miejsc. Gdy główna i rezerwa są pełne
  (12 + 5, ADR 0005), administrator najpierw usuwa gracza z jednej z list,
  dopiero potem dopisuje gościa (potwierdzone 2026-12-06).
