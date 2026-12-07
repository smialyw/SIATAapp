# Stan prac (POSTĘP)

Ostatnia aktualizacja: 7 grudnia 2026, po PR #41 (`main` = `76e3cfd`).

Ten plik mówi, co już zrobiono i na czym stanęliśmy. Każda nowa sesja powinna
go przeczytać razem z `CONTEXT.md` (słownik pojęć) i `docs/adr/` (decyzje).
Po zakończeniu dnia pracy dopisz tu zmiany.

## Czym jest aplikacja

SIATA to polska aplikacja do zapisów na treningi siatkówki (poniedziałek
i wtorek, 20:00–21:30, czas warszawski). Next.js 15 (App Router, czysty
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
- Koszt treningu dzielą obecni z listy głównej (rezerwa nie płaci). Kwota na
  osobę liczy się sama i jest zaokrąglana do grosza; nie da się jej wpisać
  ręcznie (ADR 0005, 0006, 0011, PR #23).
- Administrator to `profiles.role = 'admin'`, sprawdzany przez `is_admin()`
  (ADR 0008).
- Zablokowany gracz widzi tylko okno „Skontaktuj się z administratorem” i nie
  czyta list w bazie (ADR 0012). Zablokowanego gracza usuwa się z treningów
  ręcznie.
- Nie wysyłamy maili, także przy odwołaniu treningu (ADR 0010).

## Co jest zrobione

### Aplikacja (PR #1–#41, zmergowane poza #26 (zamknięty) i #37 (otwarty))

- **Treningi** (`app/page.js`): karty wg Stitch, przyciski zapisu i wypisu
  (RPC `sign_up` / `leave_session`) z oknem potwierdzenia wypisu, data i adres
  nad tytułem, pasek INFO i okno informacji pokazujące tylko notatkę
  administratora (PR #4, #15–#17, #30).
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
  - *Poprzednie tygodnie*: rozliczenia minionych treningów.
  - *Użytkownicy*: lista kont z e-mailami (`admin_list_users`) i
    blokowanie/odblokowanie (w aplikacji przez `admin_set_blocked` po id
    użytkownika z listy) (PR #15).
    Kliknięcie wiersza gracza otwiera okno statystyk: zakończone treningi, na
    których był obecny na liście głównej, kwota i status płatności
    („Nieopłacony” ↔ „Opłacony”, zmienia `signups.paid`), na dole „Treningów
    łącznie” i podział na opłacone / nieopłacone, różowa plakietka
    „Nieopłacony” jak w Stitch. Bez zmian w bazie (PR #40).
- **Notatka admina** (panel admina, ikonka „i”) wg Stitch: tekst z ołówkiem,
  edycja z przyciskami ✕ (anuluj) i ✓ (✓ od razu zapisuje) (PR #39).
- **Lista graczy w panelu admina**: równe podświetlenie całego wiersza po
  najechaniu (PR #38).
- **Okno blokady konta** w `components/Shell.js` (PR #8).
- **Animacje okien**: wejście 240 ms i wyjście 150 ms (tokeny `--t-enter`,
  `--t-exit`) dla wszystkich okien, toastu, notki „Dodany przez” i rozliczeń
  poprzednich tygodni. Wspólny hook `usePresence` w `lib/usePresence.js`
  trzyma element w DOM do końca animacji (klasa `.is-closing`) (PR #33).
- **Drobne poprawki wyglądu** wg przeglądu (PR #32).
- **Tło** (`components/Background.js`): `GrainGradient` z Paper Shaders
  (`@paper-design/shaders-react`) zamiast dawnego canvasu, osobne palety dla
  trybu jasnego i ciemnego w kolorach SIATA (PR #34). Ustawienia: shape
  `corners`, scale 1.17, rotation −296, speed 0.6, softness 0.56, intensity
  0.14, noise 0; „Ogranicz ruch” (`prefers-reduced-motion`) zatrzymuje animację
  (PR #35, #36).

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

## Log wypisów (PR #41 zmergowany, migracja NIE zastosowana)

- Tabela `signup_leaves` (zapis, trening, gracz/gość, `left_at`, `was_main`,
  `minutes_before`, `removed_by_admin`), wypełniana triggerem na `signups`
  przy ustawieniu `left_at`, czyli przez `leave_session` i `admin_remove_signup`.
  Czyta tylko administrator. Migracja: `supabase/migrations/20261207_signup_leaves.sql`
  (z uzupełnieniem starszych wypisów).
- **Stan bazy (sprawdzone 7 grudnia 2026 ok. 03:15):** tabeli `signup_leaves`
  ani triggera na `signups` w bazie jeszcze nie ma. Skrypt został wysłany
  właścicielowi do wklejenia w SQL Editor. Dopóki go nie uruchomi, sekcja
  „Ostatnio wypisani” się nie pokazuje, a licznik wypisów nie działa.
- Panel admina, *Aktualny tydzień*: sekcja „Ostatnio wypisani” pod listą główną
  (bez usunięć przez admina; kto zapisał się ponownie, znika z sekcji),
  plakietka „Wypis <6h” (na telefonie „<6h”). Próg 6 h zatwierdzony przez
  właściciela.
- Okno statystyk gracza: „Wypisał się: N razy” obok „Treningów łącznie”.

## Decyzje właściciela z 7 grudnia 2026

- Brak alertu, gdy na trening zapisało się za mało graczy.
- Brak dodatkowego limitu czasu na wypis (obowiązuje tylko termin 30 min
  z ADR 0002).
- Brak kary za późny wypis; plakietka „Wypis <6h” jest tylko informacją dla
  administratora.

## Otwarte (stan na 7 grudnia 2026)

- **Produkcja na Vercelu nie ma PR #39–#41.** Vercel zablokował wdrożenia
  limitem (rate limited, ok. 100 wdrożeń na dobę). Po odnowieniu limitu trzeba
  ręcznie utworzyć wdrożenie produkcyjne z `main` (Vercel → Deployments →
  Create Deployment). Do tego czasu ograniczamy pushe.
- **Migracja `signup_leaves`** do uruchomienia w SQL Editor (patrz wyżej).
- **PR #37 (otwarty):** eksperymentalne kolory tła w trybie ciemnym (bordo
  `#8F003E`, liliowy `#EBA8FF`, softness 0.7). Kolory są spoza palety design
  systemu; czeka na ocenę właściciela, nie jest zmergowany.
- Ewentualne ograniczenie podglądów Vercel (Ignored Build Step), żeby gałęzie
  `claude/...` nie zjadały limitu wdrożeń.

## Wycofane

- **Reakcje emoji** na informacji o treningu: PR #25 zmergowany, cofnięty
  w PR #27, tabela `note_reactions` usunięta (PR #28,
  `20261206_drop_note_reactions.sql`). ADR 0015 ma status „odrzucona”.

## Do zrobienia / otwarte

1. Komunikat „Awansowałeś na listę główną. Szykuj się na grę.” (ADR 0010).
   W kodzie go jeszcze nie ma.
2. Nowy przełącznik motywu `ThemeToggle`: czeka na kod komponentu od
   właściciela. Aplikacja nie ma Tailwinda, więc komponent trzeba przepisać na
   zwykły CSS.
3. Ogólna zakładka „Statystyki”: dane się zbierają (`signed_at`, `left_at`,
   `hours_before_left`, `absent`, od PR #41 też `signup_leaves`), decyzja
   o widoku wciąż niezapadła (ADR 0011). Statystyki pojedynczego gracza są już
   w zakładce Użytkownicy.
4. Zmiana nazwy „session” w kodzie: myli sesję logowania z treningiem
   (patrz `CONTEXT.md`, „Known ambiguities”).
5. Przetestować na prawdziwym koncie drobne rzeczy, które nie były jeszcze
   sprawdzone (zapis/wypis, blokada, awatary, panel admina).
6. Do sprawdzenia: aplikacja nie wywołuje `admin_generate_sessions` ani
   `admin_set_blocked_by_email`, choć funkcje są w bazie (terminy tworzy cron,
   blokada idzie po id z listy użytkowników).
7. Znaczenie statusu `closed` wciąż otwarte (`CONTEXT.md`).

## Jak pracujemy (praktyczne)

- Git na komputerze właściciela jest zalogowany na inne konto niż `smialyw`,
  więc push z lokalnego komputera zwykle kończy się błędem 403. Zmiany idą
  przez wątki w chmurze (gałąź `claude/...` i PR).
- Konektor Stitch MCP działa tylko w wątkach uruchomionych na komputerze
  właściciela.
- Vercel ma limit wdrożeń (ok. 100 na dobę), a każdy push do gałęzi z PR
  buduje podgląd. Grupujemy zmiany w jednym PR i nie robimy zbędnych pushy.
- Bazę Supabase zmieniamy tylko po wyraźnym „zastosuj”. Okno potwierdzenia
  Supabase u właściciela się nie wyświetla, więc zmiany robi się skryptem SQL
  wklejanym w SQL Editor. Kopię każdej zmiany zapisujemy w
  `supabase/migrations/`.
- Przed każdym nowym elementem sprawdzamy zgodność z design systemem
  (`siata_design_system.md`, `instructions.md_siata_design_system.md`).
- Nie wpisujemy do repo kluczy API ani haseł (`.env.local` jest poza gitem).
