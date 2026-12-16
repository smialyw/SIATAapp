# 0016. Zakończony trening w widoku i rozliczenie nieobecnych

Status: przyjęta (2026-12-08)

## Context
Po treningu (np. poniedziałek po 21:30) gracz widział od razu następny termin
z zablokowanym przyciskiem „zapisz się”, a admin tracił z oczu skład, który
trzeba jeszcze rozliczyć. Nieobecni nie płacili nic, więc zapis bez przyjścia
nic nie kosztował.

## Decision
- **Widok gracza:** zakończony trening zostaje w widoku do otwarcia zapisów na
  następny termin tego dnia (`signup_opens_at`: poniedziałek środa 00:00,
  wtorek czwartek 00:00). Karta jest wygaszona, ma plakietkę „Zakończony”,
  a zamiast przycisku zapisu jest „Zapisy ruszają za HH:mm:ss”. To samo
  odliczanie zastępuje zablokowany przycisk przed otwarciem zapisów.
  Po zakończonym poniedziałku domyślnie otwiera się zakładka „Wtorek”.
  **Zmiana z 16 grudnia 2026:** gdy następny termin jest odwołany, jego karta
  („Nie gramy” z powodem) pojawia się od razu, bez odliczania do zapisów, które
  nie ruszą. Odwołany trening po swojej dacie zostaje w widoku jak zakończony
  (wygaszony) do otwarcia zapisów na kolejny termin. Karta odwołanego ma u góry
  ceglasty pasek „Nie gramy · powód”, a w miejscu licznika następny termin
  tego dnia i odliczanie „zapisy ruszają za …”.
- **Panel admina, Aktualny tydzień:** para poniedziałek + wtorek zmienia się,
  gdy ruszają zapisy na następny wtorek (czwartek 00:00). Do tego czasu
  zakończone treningi zostają w widoku (wygaszone, „Zakończony”) z listą graczy
  i przyciskami Zapłacił / Nieobecny. Potem trafiają do zakładki
  „Poprzednie treningi” (dawniej „Poprzednie tygodnie”), gdzie też można
  oznaczyć płatność.
- **Rozliczenie (zmienia ADR 0006):** obecni z listy głównej dzielą cały koszt:
  koszt / liczba obecnych. Nieobecny ma zaległość taką, jaką płaciłby przy
  pełnym składzie: koszt / liczba osób na liście głównej. Rezerwa nie płaci.
  Przykład: 102 zł, 12 osób, 1 nieobecny → obecni po 9,27 zł, nieobecny 8,50 zł.
  Oznaczenie nieobecności nie kasuje już statusu płatności.
- **Profil:** sekcje „zapisane treningi”, „zakończone treningi” (10 ostatnich
  i „pokaż więcej”, rozwijany skład) i „moje płatności” (suma do zapłaty,
  numer do BLIK z kopiowaniem, lista z kwotą i statusem).
- **Numer do BLIK:** `settings.blik_phone`, edycja ołówkiem w „Zarządzaj
  treningami”. Gracze czytają go funkcją `blik_phone()` (settings czyta tylko
  admin).

## Consequences
- Wspólna logika w `lib/schedule.js` (`pickForDay`, `billing`, `countdown`).
- Suma „zapłacono” u admina liczy także zaległości nieobecnych.
- Kwoty liczone są na bieżąco z kosztu i składu, nie są zapisywane w bazie.
