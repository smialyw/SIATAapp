# 0001. Automatyczny awans z rezerwy

Status: przyjęta (2026-12-06)

## Context
Lista główna i rezerwowa nie są zapisane w bazie. Aplikacja wylicza je z
aktywnych zapisów (`left_at IS NULL`) posortowanych po `signed_at`: pierwsze
`max_spots` to lista główna, reszta to rezerwa.

## Decision
Gdy ktoś z listy głównej się wypisze, pierwsza osoba z rezerwy automatycznie
przechodzi na listę główną. Nikt nie musi tego zatwierdzać.

## Consequences
- Awans nie wymaga żadnego kodu ani pola w bazie, bo wynika z kolejności zapisów.
- Wypisanie musi ustawiać `left_at` (a nie usuwać wiersz), żeby kolejność zostawała stabilna.
- Osoba awansowana na razie nie dostaje powiadomienia. Powiadomienie e-mail
  będzie dodane później i dostanie osobną decyzję.
