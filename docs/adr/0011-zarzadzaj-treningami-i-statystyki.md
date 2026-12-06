# 0011. Widok „Zarządzaj treningami”, statystyki, zaokrąglanie

Status: przyjęta (2026-12-06), lista pól treningu do doprecyzowania

## Context
Panel administratora ze Stitch (`panel_admina_jasny_desktop`) pokazuje zakładki
Aktualny tydzień, Poprzednie tygodnie, Statystyki i Użytkownicy. Brakowało w nim
miejsca na dodawanie treningów (ADR 0009) i na dane treningu poza kosztem.

## Decision
1. **Goście na rezerwie:** dodawanie gościa działa do limitu 12 + 5, nie tylko
   przy wolnej liście głównej (ADR 0007).
2. **Widok „Zarządzaj treningami”:** administrator dodaje tam treningi
   (poniedziałek, wtorek lub oba dni, ADR 0009), wpisuje koszt każdego treningu
   oraz jego lokalizację (adres sali) i inne dane treningu.
3. **Statystyki:** zbieramy dla każdego gracza, kiedy się zapisał i kiedy
   wypisał (`signed_at`, `left_at`, `hours_before_left`, `absent`). Na razie
   **nigdzie tego nie wyświetlamy**: zakładka „Statystyki” z panelu nie jest
   budowana.
4. **Kwota na osobę** jest zaokrąglana do grosza (np. 360 zł / 11 = 32,73 zł).

## Consequences
- Dane do statystyk już są w `signups`, więc nie ma zmian w bazie.
- Lokalizacja treningu wymaga nowej kolumny w `sessions` (dziś jej nie ma).
- Do ustalenia: pełna lista pól treningu w widoku „Zarządzaj treningami”.
