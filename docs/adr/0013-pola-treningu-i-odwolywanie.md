# 0013. Pola treningu i odwoływanie treningów

Status: przyjęta (2026-12-06), kolumna `sessions.location` dodana w bazie

## Context
ADR 0011 zapowiada widok „Zarządzaj treningami”. Trzeba było ustalić, co w nim
administrator robi i jakie dane ma trening.

## Decision
Widok „Zarządzaj treningami” (administrator) obejmuje:
- **dodawanie treningów** (poniedziałek, wtorek lub oba dni, ADR 0009),
- **koszt** każdego treningu,
- **lokalizację** (adres sali),
- **notatkę** (pod ikonką „i”),
- **odwoływanie treningów z powodem** (`status = cancelled`, `cancel_reason`),
  także przywracanie odwołanego treningu.

Godzina 20:00 i liczba miejsc 12 + 5 zostają stałe (ADR 0002, 0005).
Zablokowanie osoby zapisanej na trening wypisuje ją automatycznie z przyszłych
treningów (zmienione 2026-12-07, ADR 0012).

## Consequences
- `sessions` potrzebuje nowej kolumny na lokalizację, np. `location text`,
  oraz możliwości jej edycji przez administratora (dziś administrator może
  zmieniać `cost`, `note`, `status`, `cancel_reason`, `max_spots`).
- Powód odwołania widzą gracze w aplikacji (bez maili, ADR 0010).
