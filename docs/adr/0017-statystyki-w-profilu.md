# 0017. Statystyki gracza w profilu

Status: przyjęta (2026-12-08)

## Context
ADR 0011 zbierał dane, ale nic z nich nie pokazywał graczom. Treningi są dwa
w tygodniu, więc trzeba było ustalić, co znaczy „seria”.

## Decision
Profil pokazuje trzy liczby:
1. **Rozegrane treningi:** zakończone, nieodwołane, lista główna i obecność.
2. **Wydane na treningi:** suma kwot oznaczonych jako zapłacone (także
   zapłacona zaległość za nieobecność).
3. **Seria:** liczba tygodni z rzędu (pon.–niedz., czas warszawski) z co
   najmniej jednym rozegranym treningiem. Drugi trening w tygodniu nie
   wydłuża serii. Tydzień bez gry nie przerywa jej, gdy wszystkie treningi
   odwołano, tydzień jeszcze trwa albo gracz został tylko na rezerwie.
   Zapis i nieobecność przerywa serię, chyba że w tym tygodniu była druga gra.

## Consequences
- Bez zmian w bazie. Profil pobiera dodatkowo listę treningów (id, data,
  status), najwyżej 1000 ostatnich.
- Liczby są liczone na bieżąco: późniejsze oznaczenie nieobecności je zmienia.

## Okno gracza (2026-12-08)
Dotknięcie gracza na liście (główna i rezerwowa) otwiera okno: awatar, nazwa,
miesiąc dołączenia, te same trzy liczby i siatka 8 ostatnich tygodni.
Właściciel zdecydował, że wydana kwota jest widoczna także dla innych graczy.
Zaległości i nieopłacone treningi nie są pokazywane. Gość nie ma konta, więc
okno pokazuje tylko nazwę i „dodany przez”.
