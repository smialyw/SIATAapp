# 0004. Treningi dodaje administrator

Status: przyjęta (2026-12-06)

## Context
Aplikacja tylko wyświetla treningi z tabeli `sessions`. Nie było ustalone,
skąd biorą się nowe terminy.

## Decision
- Treningi dodaje **administrator** ręcznie, w aplikacji.
- Administrator wybiera termin z listy: **poniedziałki i wtorki z najbliższych
  4 tygodni**. Nie wpisuje dowolnej daty.
- Nie ma automatycznego tworzenia treningów.

## Consequences
- Potrzebny jest widok administratora (dziś nie istnieje) oraz rola
  administratora w bazie (ADR 0002).
- Godziny wylicza się z wybranego dnia: start 20:00, otwarcie zapisów wg
  ADR 0003, zamknięcie 30 min przed startem wg ADR 0002. Administrator ich nie wpisuje.
- Baza powinna blokować dwa treningi w tym samym terminie (np. unikalny `starts_at`).
