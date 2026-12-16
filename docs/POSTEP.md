# Stan prac (POSTĘP)

Ostatnia aktualizacja: 11 grudnia 2026. Najnowsze zmiany są w sekcji poniżej.

Ten plik mówi, co już zrobiono i na czym stanęliśmy. Każda nowa sesja powinna
go przeczytać razem z `CONTEXT.md` (słownik pojęć) i `docs/adr/` (decyzje).
Po zakończeniu dnia pracy dopisz tu zmiany.

## 15 grudnia 2026: nadawanie roli admina (gałąź `claude/project-thread-9lrqxm`)
- Okno gracza w Użytkownikach: „nadaj admina” / „odbierz admina”, tylko dla konta z `ZAPROSZENIA_ADMIN_EMAIL` (ADR 0019).
- Endpoint `POST /api/uprawnienia`, wspólne sprawdzenie właściciela w `lib/ownerAuth.js`.
- Baza: migracja `20261215_owner_set_role.sql` (nowa funkcja tylko dla klucza serwisowego, `admin_set_role` zablokowana dla przeglądarki). Zastosowana w Supabase 15 grudnia 2026.

## Na czym stanęliśmy (11 grudnia 2026, `main` = `4114f60`, PR #89–#96 scalone)

### Ekran Treningi, stan obecny
- **Lista główna:** bez plakietki statusu („Grasz – zapraszamy” wycofane w PR #94). Na dole stonowany przycisk z konturem „opuść drużynę”, ceglany dopiero po najechaniu i dotknięciu. Okno potwierdzenia: „Na pewno opuszczasz drużynę?”.
- **Rezerwa:** pas na dole karty „Rezerwa · #N” z linkiem „wypisz się”.
- **Po zamknięciu zapisów:** tekst „Po 19:30 wypisze Cię już tylko administrator”. Na liście głównej przycisk znika.
- **Odwołany trening:** ceglany pasek „data · Nie gramy · powód”, w miejscu licznika następny termin i odliczanie do jego zapisów; „lista chętnych” tylko, gdy ktoś zdążył się zapisać; zakładka dnia na telefonie pokazuje „odwołany”; notatka administratora ukryta.
- **Adres:** mała strzałka po adresie, otwiera Mapy Google. Kropki przy dacie nie ma.
- Kolor `--alarm` (odwołanie i najechanie na „opuść drużynę”) trzeba dopisać do design systemu.

### Poza ekranem Treningi
- Przesuwanie palcem między zakładkami (PR #95) usunięte w PR #96. Zostały nowe ikony strony.
- `main` ma na GitHubie aktywną regułę: bez usuwania i force push, tylko przez PR z zielonym `Vercel` (0 zatwierdzeń).
- Repozytorium jest publiczne (właściciel poinformowany).
- Next.js 15.5 → 16.5 (gałąź `claude/next-16`): tylko podbicie wersji, bez `next.config`. Build domyślnie przez Turbopack. Zmiany łamiące w 16 nie dotyczą projektu: wszystkie strony są `'use client'`, brak middleware, `next/image` i asynchronicznych `params`. Do sprawdzenia na podglądzie Vercel po zalogowaniu.

### Panel admina, Użytkownicy (15 grudnia 2026)
- Nowy filtr „Nieopłacone (N)”: gracze z co najmniej jednym nieopłaconym zakończonym treningiem (dane jak w okienku statystyk gracza). Sortowanie od największej liczby zaległości, w wierszu też suma do zapłaty.

### Do sprawdzenia na żywej aplikacji
- Zmiany z PR #89–#93 sprawdzano na makietach z plikami CSS, nie po zalogowaniu: odwołany trening, pas rezerwy, okno „opuszczasz drużynę”, klik w adres.

### Otwarte z krytyki ekranu Treningi (23/40)
Pełna lista 39 punktów: `.impeccable/critique/2026-12-10T14-06-28Z__app-page-js.md` (tylko lokalnie). Numery F są inne niż w `docs/krytyka-ui-2026-12-10.md`.
- Zamknięte: F5, F7, F33.
- P1: F1 (brak numeru miejsca; właściciel nie chce go na liście głównej), F2 (komunikat o awansie ginie po ponownym otwarciu), F3 (błąd pobrania wygląda jak brak treningu), F6 (okno wypisu mówi o rezerwie, gdy jest pusta).

## 10 grudnia 2026 (scalone do PR #88, `main` = `62f6eba`)

Zrobione:
- Panel admina: zakładka „Najbliższe treningi” z odliczaniem do zapisów.
- `?diag`: włącznik ruchomego tła (prędkość 0.7).
- Logowanie: zalogowany jest przekierowany z `/login`; na telefonie formularz stoi nad cytatem (F1).
- Lista treningów: ciche odświeżanie (powrót na kartę, sieć, co 45 s) i komunikat o awansie z rezerwy (F2, F3).
- `/reset`: wygląd jak `/zaproszenie`, polskie błędy (F11). `/reset` i `/zaproszenie` działają tylko z linku z maila.
- `/zaproszenie`: puste pole nazwy z placeholderem „Twoja wyświetlana nazwa”.
- Profil: statystyki w karcie zawodnika.
- „Zaproś osobę” na telefonie: ponowne sprawdzenie uprawnień po zmianie tokenu.
- Szablon maila z zaproszeniem: `docs/email/zaproszenie.html` (grafiki w `public/mail/`).
- Pełna krytyka UI: `docs/krytyka-ui-2026-12-10.md` (31 punktów F1–F31).

Sprawdzone ręcznie na produkcji przez właściciela, działa:
- komunikat o awansie, pełny reset hasła z maila, ręczne wejście na `/reset` i `/zaproszenie` po zalogowaniu,
- statystyki w Profilu i przycisk „Zaproś osobę” na telefonie.

Otwarte:
- F4, F5: „Usuń z listy” i „Zablokuj” bez potwierdzenia.
- Dwóch adminów naraz: odświeżanie panelu i zapis „porównaj i ustaw” (płatność, nieobecność).
- F9: sygnał o zaległości poza Profilem. F24: zły wzorzec inicjałów w `components/ProfileTrainings.js`. Pozostałe punkty w pliku krytyki.
- Usuwanie konta z zapisami kończy się błędem w panelu Supabase (`user_id` → NULL łamie regułę tabeli `signups`): najpierw usunąć `signup_leaves` i `signups` tej osoby.
- Szablon maila resetu hasła nie jest w repo.
- Wariant menu na desktopie czeka na wybór.

## Czym jest aplikacja

SIATA to polska aplikacja do zapisów na treningi siatkówki (poniedziałek
i wtorek, 20:00–21:30, czas warszawski). Next.js 16 (App Router, Turbopack, czysty
JavaScript, bez TypeScriptu) + Supabase (logowanie i Postgres) + Vercel.
Style to zwykły CSS bez Tailwinda. Wygląd według projektu Stitch
„Siatka Ekipa Manager” oraz plików `siata_design_system.md`
i `instructions.md_siata_design_system.md` (są w plikach projektu, nie w repo).

## Zasady (ustalone w ADR 0001–0014)

- Lista główna: 12 miejsc, rezerwa najwyżej 5 (razem 17). Kolejny zapis jest
  odrzucany (ADR 0005).
- Awans z rezerwy jest automatyczny, bez zatwierdzania (ADR 0001).
- Zapis i wypis do 30 minut przed treningiem (19:30 dla 20:00). Potem zmiany
  robi tylko administrator (ADR 0002).
- Zapisy na poniedziałek otwierają się w środę 00:00, na wtorek w czwartek
  00:00 w poprzednim tygodniu (ADR 0003).
- Gości dodaje tylko administrator, bez limitu; gość trafia na pierwsze wolne
  miejsce, także na rezerwę (ADR 0007, 0011).
- Koszt treningu dzielą obecni z listy głównej (rezerwa nie płaci); nieobecny ma zaległość koszt / lista główna (ADR 0016). Kwota na
  osobę liczy się sama i jest zaokrąglana do grosza; nie da się jej wpisać
  ręcznie (ADR 0005, 0006, 0011, PR #23).
- Administrator to `profiles.role = 'admin'`, sprawdzany przez `is_admin()`
  (ADR 0008).
- Zablokowany gracz widzi tylko okno „Skontaktuj się z administratorem” i nie
  czyta list w bazie (ADR 0012). Zablokowanego gracza usuwa się z treningów
  ręcznie.
- Nie wysyłamy maili, także przy odwołaniu treningu (ADR 0010).

## Co jest zrobione

### Aplikacja (PR #1–#30, wszystkie zmergowane poza #26, który zamknięto)

- **Treningi** (`app/page.js`): karty wg Stitch, przyciski zapisu i wypisu
  (RPC `sign_up` / `leave_session`) z oknem potwierdzenia wypisu, data i adres
  nad tytułem, pasek INFO i okno informacji pokazujące tylko notatkę
  administratora (PR #4, #15–#17, #30).
- **Odliczanie do zapisów**: zanim ruszą zapisy, zablokowany przycisk
  pokazuje „zapisy ruszają za HH:mm:ss” (czas z `sessions.signup_opens_at`,
  zegar co sekundę); po dojściu do zera lista odświeża się sama.
- **Logowanie** (`/login`, `/reset`) wg Stitch (PR #2).
- **Nagłówek i menu** wg Stitch: Treningi / Profil / Panel Admina, plakietka
  „TRYB: ADMIN”, ikony, siatka 2×2 na telefonie, wylogowanie w Profilu
  (PR #11, #12, #20).
- **Profil** (`/profil`): przełącznik jasny/ciemny, awatar JPG/PNG z kontrolą
  pliku, kadrowaniem (przeciąganie, powiększenie, klawiatura) i kompresją do
  JPEG 256×256 (PR #11, #22, #24, ADR 0014).
- **Okrągłe awatary** bez ramki w nagłówku i na listach, jednolita numeracja
  list (PR #29).
- **Panel admina** (`/admin`):
  - *Aktualny tydzień*: lista główna i rezerwa, dodawanie gości, usuwanie
    zapisu (`admin_remove_signup`), oznaczanie nieobecnych i zapłaconych,
    kwota na osobę tylko do odczytu, podsumowanie kosztów (PR #9, #10, #18,
    #19, #23).
  - *Zarządzaj treningami*: dwa cykliczne treningi (poniedziałek i wtorek)
    ze wzorem koszt / lokalizacja / notatka (`admin_save_weekly`), lokalizacja
    jako tekst z ołówkiem, przycisk „Wstrzymaj następny trening” z powodem
    (PR #13, #14, #21).
  - *Poprzednie treningi* (dawniej „Poprzednie tygodnie”): rozliczenia minionych treningów.
  - *Użytkownicy*: lista kont z e-mailami (`admin_list_users`) i
    blokowanie/odblokowanie (w aplikacji przez `admin_set_blocked` po id
    użytkownika z listy) (PR #15).
    Kliknięcie wiersza gracza otwiera okno statystyk: zakończone treningi, na
    których był obecny na liście głównej, kwota i status płatności
    („Nieopłacony” ↔ „Opłacony”, zmienia `signups.paid`), na dole „Treningów
    łącznie” i podział na opłacone / nieopłacone. Bez zmian w bazie.
- **Okno blokady konta** w `components/Shell.js` (PR #8).
- **Animacje okien**: wejście 240 ms i wyjście 150 ms (tokeny `--t-enter`,
  `--t-exit`) dla wszystkich okien, toastu, notki „Dodany przez” i rozliczeń
  poprzednich tygodni. Wspólny hook `usePresence` w `lib/usePresence.js`
  trzyma element w DOM do końca animacji (klasa `.is-closing`).
- **Ruch w całej aplikacji** (grudzień 2026, `app/motion.css`): token ease-in-out
  `--e-io` (najechanie 180 ms `--t-hover`, przesunięcia 320 ms `--t-move`), wciśnięcie
  dalej 120 ms ease-out. Przesuwany wskaźnik aktywnej zakładki (`lib/useIndicator.js`:
  menu, przełączniki dni, zakładki panelu i logowania), przejście między ekranami,
  zmiana dnia z kierunku dnia, wiersze list kolejno, licznik i pasek po zapisie,
  zmiana motywu przez View Transitions, ikony reagujące na najechanie. Ograniczony
  ruch (`--m: 0`): bez przesunięć i pętli, przenikania zostają.

### Baza Supabase (kopie w `supabase/migrations/`, wszystkie oznaczone jako zastosowane)

- `sign_up`: limit rezerwy 5.
- `leave_session`: termin 30 min przed startem.
- `admin_add_guest`: gość także na rezerwę do 12 + 5.
- `generate_sessions`: otwarcie zapisów = dzień treningu − 5 dni.
- `admin_generate_sessions`, `admin_set_blocked_by_email`, `admin_list_users`,
  `admin_save_weekly` (z poprawką `WHERE` z PR #28).
- `sessions.location`, kolumny wzoru tygodnia w `settings`
  (`location_mon/tue`, `note_mon/tue`).
- pg_cron `siata-generate-sessions`: codziennie 03:00 UTC
  `generate_sessions(4)`, czyli terminy tworzą się same.
- Zablokowani nie czytają list (`blocked_users_no_read`).
- Bucket `avatars` i polityki (ADR 0014).

## Log wypisów (PR w toku, migracja NIE zastosowana)

- Tabela `signup_leaves` (zapis, trening, gracz/gość, `left_at`, `was_main`,
  `minutes_before`, `removed_by_admin`), wypełniana triggerem na `signups`
  przy ustawieniu `left_at`, czyli przez `leave_session` i `admin_remove_signup`.
  Czyta tylko administrator. Migracja: `supabase/migrations/20261207_signup_leaves.sql`
  (z uzupełnieniem starszych wypisów). Czeka na „zastosuj” właściciela.
- Panel admina, *Aktualny tydzień*: sekcja „Ostatnio wypisani” pod listą główną
  (bez usunięć przez admina; kto zapisał się ponownie, znika z sekcji),
  plakietka „Wypis <6h” (na telefonie „<6h”).
- Okno statystyk gracza: „Wypisał się: N razy” obok „Treningów łącznie”.

## Zakończony trening, profil i BLIK (8 grudnia 2026, ADR 0016)

- Treningi gracza: zakończony trening zostaje (wygaszony, „Zakończony”) do otwarcia
  kolejnych zapisów; przycisk „zapisy ruszają za HH:mm:ss” (połączone z odliczaniem z PR #44); po poniedziałku
  domyślnie wtorek.
- Admin (9.12.2026): „Aktualny tydzień” pokazuje dwa najbliższe treningi (trwający też); skończony przechodzi
  do zakładki „Zakończone treningi” 90 minut po starcie. Tam widać dwa ostatnie zakończone treningi z pełną
  obsługą (skład, Zapłacił / Nieobecny, rozliczenie), a przyciski „Poprzedni trening” / „Następny trening”
  przesuwają okno dwóch kolejnych treningów o jeden (odwołane są pomijane; sięga ok. 40 ostatnich treningów).
  Pole „Numer do BLIK” jest w „Zarządzaj treningami”.
- Rozliczenie: nieobecny ma zaległość koszt / lista główna, obecni dzielą koszt.
- Profil: zapisane treningi, historia gier i płatności (jeden boks, 9.12.2026: zamiast osobnych „zakończone treningi” i „moje płatności”; u góry cicha linijka „Wszystko opłacone” albo jasny panel z kwotą i BLIK-iem, w wierszu kwota i status, „zapłacone” bez plakietki), moje statystyki.
- Baza: `settings.blik_phone` + `blik_phone()` (`20261208_blik_phone.sql`, zastosowane).

## Menu i przełączniki panelu admina (8 grudnia 2026)

Zatwierdzone na klikalnym prototypie, wdrożone w gałęzi `claude/admin-przelaczniki`.

- Menu główne (cała aplikacja): wybrana pozycja rozsuwa nazwę, pozostałe to
  ikony. Telefon: pływający dok w obu motywach (zastępuje dolny pasek i jasną
  pigułkę „Crest”). Komputer: w nagłówku.
- Zakładki panelu: linia pod wybraną, tło pod kursorem; na telefonie cztery
  równe kolumny (ikona nad nazwą).
- Przełącznik dnia na telefonie: rozciągana płytka z datą i obsadą.
- „Zapł.” i „Nieob.”: kolor rozlewa się od dotknięcia, rysowany ptaszek
  i przekreślenie; kosz uchyla pokrywę.
- Sprężyna to token `--spring` w `app/globals.css`; komponenty w
  `components/AdminSwitches.js`.
- Nie klikano na żywych danych: samych przełączników płatności i obecności po
  wdrożeniu trzeba spróbować na prawdziwym wpisie.

## Panel admina: równe karty i klawiatura na telefonie (8 grudnia 2026)

- Aktualny tydzień na komputerze: karty obu dni mają tę samą wysokość, listy
  zaczynają się równo (CSS subgrid, klasa `adm-week`).
- Telefon: po otwarciu klawiatury edytowane pole przewija się na widok, a okna
  dialogowe mieszczą się nad klawiaturą (`lib/useKeyboardAware.js`).
  Sprawdzone tylko na symulacji; do potwierdzenia na prawdziwym telefonie.

## Notatka na karcie treningu (8 grudnia 2026)

- Wybrany wariant C: ogłoszenie w kolorze szałwii na całą szerokość u góry
  karty, z pełną treścią. Zastępuje pasek „INFO” i okno „informacja o treningu”.
- Na komputerze karty obu dni mają tę samą wysokość.
- Teksty w panelu admina mówią teraz o „karcie treningu”.

## Menu główne w kształcie kapsuły (8 grudnia 2026)

- Menu w nagłówku i dok na telefonie mają w pełni zaokrąglone końce
  (wariant A). Pozostałe przełączniki bez zmian.

## Stan zapisów jako stos kółek (8 grudnia 2026)

- Płaski pasek zastąpiony stosem kółek (wariant E z wolnymi miejscami):
  zdjęcie albo litera gracza, wolne miejsca przerywane, rezerwa jako małe pola.
- Komponent `components/SpotStack.js`.

## Przełącznik dni i korona administratora (8.12.2026)

- Przełącznik poniedziałek/wtorek na telefonie wygląda tak samo w obu motywach: podkreślenie i licznik tekstem (dotąd ciemny motyw miał segmenty).
- Zniknęła plakietka „TRYB: ADMIN”. Administratora oznacza mała przechylona korona na rogu awatara; czytnik ekranu słyszy „(administrator)” w nazwie linku do profilu.

## Statystyki w profilu (8.12.2026)

- Pod kartą zawodnika sekcja „moje statystyki”: rozegrane treningi, wydane na treningi, seria w tygodniach (ADR 0017). Bez zmian w bazie.

## Okno gracza (8.12.2026)

- Wiersz na liście treningu otwiera okno gracza (wariant B z prototypu): trzy statystyki, 8 tygodni pon./wt. (ADR 0017).
- Plakietka „Gość” nie jest już przyciskiem; „dodany przez” jest w oknie.
- Dane gracza i statystyki są wspólne dla profilu i okna (`lib/trainings.js`).

## Płynność na słabszych urządzeniach (9.12.2026)

- Tło rysuje się najwyżej 30 razy na sekundę (24 na telefonie), na płótnie 0,3 MP zamiast ok. 1 MP. Podczas przewijania stoi. Gdy strona zaczyna szarpać, schodzi o stopień niżej (24 → 15 klatek), a na końcu zostaje nieruchoma klatka. Wybrany stopień trzyma się do końca sesji karty.
- Płótno tła ma wysokość „dużego” okna (`100lvh`), więc chowanie paska adresu na telefonie nie zmienia jego rozmiaru podczas przewijania.
- Jasny motyw: karty bez `backdrop-filter` (rozmycie pod ruchomym tłem liczyło się co klatkę).

## Płynność animacji interfejsu na telefonie (9.12.2026)

- Zdjęte `backdrop-filter` z dolnej nawigacji, pływającego przełącznika dni w panelu admina i teł okien: rozmycie pod ruchomym tłem liczyło się przy każdej klatce. Zamiast tego tła są prawie pełne.
- Tło animowane stoi ok. 0,9 s po dotknięciu, kliknięciu i klawiszu, czyli na czas animacji zmiany ekranu lub dnia.

## Wycofane

- **Reakcje emoji** na informacji o treningu: PR #25 zmergowany, cofnięty
  w PR #27, tabela `note_reactions` usunięta (PR #28,
  `20261206_drop_note_reactions.sql`). ADR 0015 ma status „odrzucona”.

## Do zrobienia / otwarte

1. Zrobione: komunikat o awansie z rezerwy (ADR 0010), patrz 10 grudnia.
2. Nowy przełącznik motywu `ThemeToggle`: czeka na kod komponentu od
   właściciela. Aplikacja nie ma Tailwinda, więc komponent trzeba przepisać na
   zwykły CSS.
3. Zakładka „Statystyki”: dane się zbierają (`signed_at`, `left_at`,
   `hours_before_left`, `absent`), decyzja o widoku czeka (ADR 0011).
4. Zmiana nazwy „session” w kodzie: myli sesję logowania z treningiem
   (patrz `CONTEXT.md`, „Known ambiguities”).
5. Przetestować na prawdziwym koncie drobne rzeczy, które nie były jeszcze
   sprawdzone (zapis/wypis, blokada, awatary, panel admina).
6. Do sprawdzenia: aplikacja nie wywołuje `admin_generate_sessions` ani
   `admin_set_blocked_by_email`, choć funkcje są w bazie (terminy tworzy cron,
   blokada idzie po id z listy użytkowników).
7. Znaczenie statusu `closed` wciąż otwarte (`CONTEXT.md`).
8. `CLAUDE.md` opisuje tylko trasy `/`, `/login`, `/reset`; są już też
   `/profil` i `/admin`.

## Jak pracujemy (praktyczne)

- Push z komputera właściciela działa (`gh` zalogowany jako `smialyw`,
  sprawdzone 10.12.2026). Zmiany idą na gałąź `claude/...` i PR; scala właściciel.
- Nowy wygląd: najpierw prototyp w `F:\SiataCLAUDE\prototypy\` (poza repo),
  właściciel wybiera wariant, potem wdrożenie.
- Konektor Stitch MCP działa tylko w wątkach uruchomionych na komputerze
  właściciela.
- Bazę Supabase zmieniamy tylko po wyraźnym „zastosuj”. Okno potwierdzenia
  Supabase u właściciela się nie wyświetla, więc zmiany robi się skryptem SQL
  wklejanym w SQL Editor. Kopię każdej zmiany zapisujemy w
  `supabase/migrations/`.
- Przed każdym nowym elementem sprawdzamy zgodność z design systemem
  (`siata_design_system.md`, `instructions.md_siata_design_system.md`).
- Nie wpisujemy do repo kluczy API ani haseł (`.env.local` jest poza gitem).
