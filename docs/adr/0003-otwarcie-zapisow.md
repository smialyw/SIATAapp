# 0003. Otwarcie zapisów

Status: przyjęta (2026-12-06)

## Context
Każdy trening ma `signup_opens_at`. Trzeba było ustalić, kiedy zapisy się
otwierają.

## Decision
- Trening w **poniedziałek**: zapisy otwierają się w **środę o 00:00**
  (Europe/Warsaw) w poprzedzającym tygodniu.
- Trening we **wtorek**: zapisy otwierają się w **czwartek o 00:00**
  (Europe/Warsaw) w poprzedzającym tygodniu.
- W obu przypadkach okno trwa do 30 minut przed startem (ADR 0002).

## Consequences
- Okno trwa około 5 dni i 19,5 godziny dla obu dni treningowych.
- Godziny liczymy w czasie warszawskim. Przy zmianie czasu (marzec, październik)
  `signup_opens_at` zapisane w UTC musi to uwzględniać.
- Założenie (do potwierdzenia): status `closed` służy tylko administratorowi
  do ręcznego, wcześniejszego zamknięcia zapisów.
