# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Znajomi, którzy razem grają amatorsko w siatkówkę. Grupa nie ma stałego rozmiaru. Gracze zapisują się i wypisują z treningów, głównie z telefonu, często krótko przed treningiem. Dwóch administratorów dodaje treningi i gości, edytuje listy, oznacza nieobecnych i rozlicza koszty.

## Product Purpose

SIATA zastępuje zapisy na czacie lub w ankiecie. Pilnuje okien zapisów, kolejności na liście głównej (12 miejsc) i rezerwowej (do 5), sama awansuje rezerwowych, gdy ktoś się wypisze, i dzieli koszt treningu na obecnych z listy głównej. Sukces: każdy wie, czy gra, a administratorzy nie liczą niczego ręcznie.

## Operating Context

Treningi w poniedziałki i wtorki, 20:00–21:30, czas warszawski. Zapisy na poniedziałek otwierają się w środę 00:00, na wtorek w czwartek 00:00 poprzedniego tygodnia; zapis i wypis kończą się 30 minut przed treningiem. Bez maili: wszystkie powiadomienia są w aplikacji. Zasady szczegółowo w `CONTEXT.md` i `docs/adr/`.

## Capabilities and Constraints

- Next.js 15 (App Router, JavaScript) + Supabase, wszystko po stronie przeglądarki; zwykły globalny CSS z tokenami w `app/globals.css`, motyw ciemny domyślnie i jasny.
- Cały interfejs po polsku; nowe teksty też po polsku.
- Ekrany: Treningi, Logowanie/Reset hasła, Profil (motyw, awatar), Panel admina.
- Rozmiar grupy nie jest ustalony.

## Brand Commitments

- Nazwa SIATA. Wygląd zatwierdzony według ekranów Stitch „Siatka Ekipa Manager” i pliku `siata_design_system.md` (w plikach projektu, poza repo), który jest wiążący. Nie przebudowywać wyglądu, tylko dopracowywać.
- Fonty Unbounded, Lexend i Faster One (lokalne pliki w `app/fonts/`).

## Evidence on Hand

Brak opinii, statystyk użycia czy zdjęć. Nie wymyślać ich.

## Product Principles

1. Gracz w kilka sekund wie, czy gra i na którym jest miejscu.
2. Zasady (okna, limity, koszty) egzekwuje system, nie ludzie.
3. Mobile first: wszystko wygodne kciukiem na telefonie.
4. Dopracowanie zamiast przebudowy: zatwierdzony wygląd zostaje.
