# Krytyka interfejsu SIATA (10.12.2026)

Metoda: dwa niezależne przeglądy. A to ocena projektu (kod plus oglądany ekran logowania), B to detektor Impeccable. Wizualnie sprawdzony został tylko `/login` (390 i 1280 px, jasny i ciemny motyw). Ekrany za logowaniem (Treningi, Profil, Admin, `/zaproszenie`) oceniono z kodu, bo lokalna aplikacja używa prawdziwej bazy produkcyjnej. Znaczniki: [WIZ] = widziane w przeglądarce, [KOD] = z kodu, bez weryfikacji wizualnej.

Ocena ogólna: **24/40, akceptowalnie (60%)**.

| # | Heurystyka | Wynik | Co da kolejny punkt |
|---|---|---|---|
| 1 | Widoczność statusu | 2 | F2, F3, F6, F7, F8 |
| 2 | Zgodność z rzeczywistością | 3 | F14, F26 |
| 3 | Kontrola i swoboda | 3 | F4, F5, F15 |
| 4 | Spójność i standardy | 2 | F11, F13, F18, F26 |
| 5 | Zapobieganie błędom | 2 | F4, F5, F17 |
| 6 | Rozpoznawanie, nie przypominanie | 3 | F9, F22, F26 |
| 7 | Elastyczność i efektywność | 2 | F1, F10 |
| 8 | Estetyka i minimalizm | 3 | F1, F13, F19, F20 |
| 9 | Rozpoznawanie i naprawa błędów | 2 | F11, F12 |
| 10 | Pomoc i dokumentacja | 2 | F6, F14, F29 |

## Specyficzność projektu
Projekt jest zaprojektowany dla tego produktu. Najmocniej widać to w: stosie kółek miejsc z kółkiem „Ty”, wielkiej liczbie `n/12`, odliczaniu „zapisy ruszają za…” wbudowanym w przycisk, wygaszonej karcie zakończonego treningu, pływającej kapsule nawigacji i logo w Faster One. Słabsze miejsca: panel admina (generyczny stos kart z chipami 11 px), hero logowania (cytat i „RRRAZ”, osobowość nieproduktywna) i `/reset` (wygląda jak inny produkt).

## Mocne strony
1. Hierarchia karty treningu: dzień, duża liczba, stos kółek, jedno CTA. W kilka sekund widać, czy się gra.
2. Komunikaty zapisu i wypisu tłumaczą skutek („Awansujesz automatycznie…”), potwierdzenie wypisu pokazuje czas do treningu. Błąd jest trwały, sukces znika sam.
3. Przepływ `/zaproszenie`: osobne stany (szkielet, „zaproszenie już nie działa”, sukces), formularz w zasięgu od pierwszego ekranu na telefonie.
4. Podsumowanie rozliczenia w karcie admina (obecni, kwota na osobę, zapłacono x/y).

## Obciążenie poznawcze
- **Gracz (`/`, `/profil`):** niskie do umiarkowanego, 1–2 porażki checklisty. Informacja „ile jestem winien i na jaki numer BLIK” jest ukryta w Profilu (F9). Przy logowaniu formularz jest poza zasięgiem (F1, F13).
- **Administrator (`/admin`):** wysokie, 4 porażki. „Najbliższe” ma ok. 45 kontrolek naraz (4 zakładki, 2 dni, „Odwołaj”, „Dodaj powiadomienie”, edycja godzin, koszt, do 12 wierszy po 3 akcje). „Użytkownicy” upychają wyszukiwarkę, 3 filtry, zaproszenie i 15 wierszy po 2 przyciski. Na telefonie dół ekranu zajmują dok (3 pozycje), przełącznik dnia (2) i 4 zakładki. Zaległości nie widać na jednym ekranie (F10), BLIK siedzi w „Zarządzaj treningami” (F30).

## Podróż emocjonalna
- **Logowanie: tarcie.** Ciepłe hero, potem czekanie, aż formularz wejdzie w zasięg kciuka (F1).
- **Zapis: ulga.** Najlepszy moment aplikacji: jedno dotknięcie, komunikat „Zapisano na listę główną”, podświetlone „(Ty)”.
- **Rezerwa: niepewność.** Brak komunikatu o awansie (F3) i brak odświeżania (F2). Gracz wraca do pytania na czacie.
- **Po treningu: obowiązek.** Zaległość ukryta w Profilu (F9), admin przeklikuje 12 wierszy (F10).
- **Admin: lęk przed nieodwracalnym.** „Usuń” i „Zablokuj” jednym dotknięciem (F4, F5).

## Wszystkie findingi (31)
Priorytety: P0 blokuje, P1 poważne, P2 mniejsze, P3 szlif.

### P1

**F1 [WIZ] P1, heurystyka 7/8. Formularz logowania poniżej zgięcia na telefonie.**
- Gdzie: `app/login/page.js:54-99`, `app/login/login.css:3`.
- Pomiar 390×844: nagłówek 96–184 px, e-mail 596–645, hasło 693–742, przycisk „Zaloguj się” 770–824 (okno 844), cała strona 1080 px. W prawdziwej przeglądarce mobilnej przycisk jest poza ekranem, a klawiatura pogarsza to jeszcze bardziej.
- Dlaczego: to bramka do całej aplikacji. `/zaproszenie` już to rozwiązało (komentarz „formularz ma być w zasięgu od pierwszego ekranu”, ukryte `lg-facts`), a logowanie nie. Niespójność.
- Poprawka: na `<900px` przenieść formularz nad cytat i fakty (CSS `order`) albo skrócić hero jak na `/zaproszenie`. Polecenie: `/impeccable layout`.

**F2 [KOD] P1, heurystyka 1. Lista nigdy się nie odświeża sama.**
- Gdzie: `app/page.js:260-323`.
- Jedyny `setInterval` (linie 320–323) tylko przelicza stan lokalny. Brak realtime, `visibilitychange` i ponownego pobrania po powrocie na kartę (potwierdzone grepem). Ikona odświeżania jest na desktopie ukryta (`training.css:117`).
- Dlaczego: „gracz wie, czy gra” to zasada produktu. Awans z rezerwy (ADR 0001) nie jest widoczny, dopóki ktoś nie odświeży ręcznie.
- Poprawka: ponowne pobranie przy `visibilitychange` i `focus`, odpytywanie co 30–60 s w oknie zapisów, najlepiej realtime Supabase na `signups`. Polecenie: `/impeccable harden`.

**F3 [KOD] P1, heurystyka 1. Komunikat o awansie z ADR 0010 nie istnieje w kodzie.**
- Gdzie: ADR 0010 pkt 1. Grep po „Awansowałeś” i „awans” w `*.js`, `*.css` daje tylko tekst w `app/admin/page.js:440`.
- Dlaczego: bez maili i push jedyny kanał to ekran, a ten kanał nie jest zbudowany.
- Poprawka: przy każdym pobraniu listy porównać pozycję użytkownika z poprzednią. Gdy rezerwa zmieniła się w listę główną, pokazać trwały komunikat „Awansowałeś na listę główną. Szykuj się na grę.” na karcie.

**F4 [KOD] P1, heurystyka 5/3. Admin: „Usuń gracza” bez potwierdzenia i bez cofnięcia, tuż obok „Nieob.”.**
- Gdzie: `app/admin/page.js:376` (lista główna), `:447` (rezerwa), `:148` (`admin_remove_signup`). CSS: `app/admin/admin.css:57,59,123`.
- Kosz 32×32 px w odstępie 4 px od chipów „Zapł.” i „Nieob.” na telefonie. Jedno dotknięcie wypisuje osobę i awansuje pierwszą rezerwę, czego nie da się cofnąć.
- Poprawka: przenieść „Usuń z listy” do menu wiersza albo wymagać potwierdzenia („Usunąć X z listy głównej? Pierwsza osoba z rezerwy awansuje.”). Zwiększyć odstęp od chipów.

**F5 [KOD] P1, heurystyka 5. Admin: „Zablokuj” jednym dotknięciem.**
- Gdzie: `app/admin/page.js:1089-1094` i `:1145`.
- Przycisk w każdym wierszu użytkownika od razu odcina osobę od aplikacji (`admin_set_blocked`), bez potwierdzenia. Stoi w klikalnym wierszu otwierającym modal, więc łatwo w niego trafić zamiast w wiersz.
- Poprawka: modal potwierdzenia z nickiem. Przenieść „Zablokuj” do modalu podsumowania gracza.

### P2

**F6 [KOD] P2, heurystyka 1/10. Zablokowane „wypisz się” i „zapisz się” bez widocznej przyczyny na telefonie.**
- Gdzie: `app/page.js:151` (`title` tylko przy `!canLeave`), `:157`.
- Wyjaśnienie „Wypisanie jest już niemożliwe. Skontaktuj się z administratorem.” jest w `title`, który nie działa na dotyk. Zablokowany „zapisz się” w stanie „zapisy zamknięte” nie zmienia etykiety, tylko wyszarza się do 50% (`.btn:disabled`).
- Poprawka: zmieniać etykietę przycisku („zapisy zamknięte”, „zapisy od środy 00:00”) i pokazać zdanie o wypisie jako tekst pod przyciskiem.

**F7 [KOD] P2, heurystyka 8/1. Kluczowe daty to tekst 11 px w kolorze wyciszonym.**
- Gdzie: `app/page.js:130-133`, `app/training.css:39`.
- „Zamknięcie 19:30” i status zapisów to najważniejsza informacja dnia treningowego, a wyglądają jak metadane.
- Poprawka: min. 13–14 px i pełny kontrast `--tx` dla „zapisy do HH:MM”, w linii z licznikiem wolnych miejsc.

**F8 [KOD] P2, heurystyka 1. Brak numeru miejsca w odznace „Zapisany”.**
- Gdzie: `app/page.js:147-150`.
- „Zapisany · rezerwa” nie podaje numeru, choć lista rezerwowa go ma. Na liście głównej numer widać tylko w wierszu, który na telefonie trzeba znaleźć w 12 wierszach.
- Poprawka: „Zapisany · miejsce 7” i „Rezerwa #2” w odznace.

**F9 [KOD] P2, heurystyka 6/1. Zaległość płatności ukryta w Profilu.**
- Gdzie: `components/ProfileTrainings.js:168-184`, `app/profil/page.js:76-128`, `components/Shell.js:75-77`.
- Blok „do zapłaty” z BLIK ma na telefonie przed sobą kartę tożsamości, statystyki i listę zapisów. Nic w nagłówku, doku ani na „Treningach” nie sygnalizuje długu.
- Poprawka: kropka lub liczba przy „Profil” w doku, pasek „Do zapłaty 25 zł · BLIK” u góry „Treningów”, blok „do zapłaty” na górze Profilu.

**F10 [KOD] P2, heurystyka 7. Admin: rozliczanie bez filtra „z zaległościami” i bez akcji hurtowych.**
- Gdzie: `app/admin/page.js:1126` (filtry „Wszyscy/Admini/Zablokowani”), `:1143` (licznik `· n nieopł.` tylko w wierszu), `:370` (chip „Zapł.” po jednej osobie), `:878` (druga ścieżka płatności w modalu użytkownika).
- Rozliczający admin nie ma widoku „kto komu jest winien”, a płatność oznacza się w dwóch miejscach.
- Poprawka: filtr „Z zaległościami” z sumą i sortowaniem po kwocie. Akcja „Oznacz wszystkich obecnych jako zapłaconych” z potwierdzeniem.

**F11 [KOD] P2, heurystyka 4/9. `/reset` wygląda i działa inaczej niż reszta.**
- Gdzie: `app/reset/page.js:22-33`.
- Stare style `.card.narrow` i `.field`. `setErr(error.message)` pokazuje surowy angielski komunikat, bez `role="alert"`. Stan „Link wygasł” nie ma linku do `/login` (ślepy zaułek). Brak „Pokaż hasło”.
- Poprawka: układ jak `/zaproszenie`, mapa błędów po polsku, CTA „Przejdź do logowania”.

**F12 [KOD] P2, heurystyka 9. Surowe komunikaty błędów z Supabase.**
- Gdzie: `app/login/page.js:44`, `app/page.js:274,432`, `app/admin/page.js:189,197,577,1127` i inne `setError(e.message)`.
- Niezmapowane błędy trafiają do użytkownika po angielsku. `actionError()` w `app/page.js:58` jest dobry, ale używany tylko tam.
- Poprawka: jedna wspólna funkcja mapująca błędy po polsku z komunikatem awaryjnym „Coś poszło nie tak. Spróbuj ponownie.”.

**F13 [WIZ] P2, heurystyka 4/8. Cytat z piosenki i czwarta czcionka na logowaniu.**
- Gdzie: `app/login/page.js:56-62`, `app/login/login.css:50-55` (Indie Flower).
- `PRODUCT.md` wiąże trzy fonty, a tu jest czwarty. Cztery wersy cudzego tekstu w aplikacji (kwestia praw). Cytat zajmuje ok. 150 px na telefonie i odpowiada za F1.
- Poprawka: usunąć cytat albo zastąpić krótkim własnym zdaniem w Lexendzie. Jeśli ma zostać, potraktować go jako świadomy wyjątek od Brand Commitments.

**F14 [WIZ] P2, heurystyka 2. „Zapisy od: Środa · 00:00” jest nieprawdziwe dla wtorku.**
- Gdzie: `app/login/page.js:66`, `app/zaproszenie/page.js:110`.
- Zapisy na wtorek otwierają się w czwartek 00:00 (`PRODUCT.md`).
- Poprawka: „Poniedziałek: zapisy od środy, wtorek: od czwartku, zawsze o 00:00”.

**F15 [KOD] P2, heurystyka 3. Brak Esc i zarządzania fokusem w kilku modalach.**
- Gdzie: `app/page.js:456-463` (potwierdzenie wypisu: tylko klik w tło), `app/admin/page.js:299-326` i `:591-604` (modale notatki, odwołania, wstrzymania). W całym `app/` są tylko 4 trafienia „Escape”.
- `aria-modal="true"` bez przeniesienia fokusu i bez Esc. `PlayerModal.js` robi to poprawnie, więc standard istnieje, ale nie jest użyty wszędzie.
- Poprawka: wspólny hook modala (fokus, Esc, zwrot fokusu).

**F16 [KOD] P2, heurystyka 4 (dostępność). Przełącznik „Nieob.” odwraca etykietę wraz z `aria-pressed`.**
- Gdzie: `app/admin/page.js:373`.
- `aria-label` zmienia się z „Nieobecny” na „Obecny”, a `aria-pressed` też się przełącza. Czytnik mówi „Obecny, przycisk wciśnięty” o nieobecnej osobie.
- Poprawka: stała etykieta „Nieobecny” z `aria-pressed`, albo zmienna etykieta bez `aria-pressed`.

**F17 [KOD] P2, heurystyka 5. Za małe cele dotykowe i tekst w panelu admina.**
- Gdzie: `app/admin/admin.css:57` (`.adm-chip` height 32px, font 11px), `:59` (ikona 32 px), `:323` (zakładki 10,5 px), `:332` (`small` w przełączniku dnia 10 px), `:101,222` (11 px). Powiększenie pseudoelementem w `:179` jest niemal wyłącznie pionowe.
- Cele poniżej 44 px, a chipy obok siebie nadal wymagają precyzji.
- Poprawka: chip min. 40–44 px, tekst min. 12 px, w wierszu jedna akcja główna plus menu „więcej”.

**F18 [KOD] P2, heurystyka 4/1. Trzy wzorce zapisywania w panelu.**
- Gdzie: `app/admin/page.js:281` (koszt w karcie treningu zapisuje się na `onBlur` bez informacji; stan `saved` z `:176` nie jest nigdzie wyświetlany), `:743` (przycisk „Zapisz” w WeeklyCard), `:539,723` (inline z ptaszkiem, Enterem i toastem).
- Ta sama czynność („zapisz koszt”) działa różnie. W jednym miejscu zapis jest cichy, a błąd sieci może rozjechać rozliczenia bez wiedzy admina.
- Poprawka: jeden wzorzec z widocznym potwierdzeniem „Zapisano”.

**F19 [KOD] P2, heurystyka 8. Dwa pływające paski na dole w adminie na telefonie.**
- Gdzie: `app/admin/admin.css:129,329` (`.adm-dayswitch` fixed, `bottom: calc(82px + …)`), `app/globals.css:89` (dok). Strona rezerwuje tylko `padding-bottom:72px` (`admin.css:136`).
- Dok plus przełącznik dnia zajmują ok. 130 px dołu ekranu na długiej liście 12 wierszy.
- Poprawka: przełącznik dnia jako sticky pod zakładkami zamiast drugiego pływającego paska.

**F20 [KOD] P2, heurystyka 8 (dostępność). Kontrast wygaszonej karty zakończonego treningu.**
- Gdzie: `app/training.css:168-172` (`opacity:.55` na całej treści, `.btn-countdown{opacity:.72}`).
- W jasnym motywie wyciszony tekst z opacity .55 daje szacunkowo ok. 2,4:1 (obliczone ręcznie, nie zmierzone narzędziem), poniżej 4,5:1 dla tekstu 11–12 px, a „n na liście”, godziny i licznik nadal niosą informację.
- Poprawka: wygaszać kolorem, nie `opacity` całości, i trzymać min. 4,5:1.

**F21 [KOD] P2, treść/prywatność (pytanie otwarte). Okno gracza pokazuje „wydane na treningi” każdego gracza.**
- Gdzie: `components/PlayerModal.js:54-57` przy kliknięciu w dowolny wiersz listy.
- Jeśli RLS na to pozwala, każdy widzi wydatki każdego. Nie sprawdzono, czy dane faktycznie wracają dla cudzych profili.
- Poprawka: ukryć kwotę dla cudzych profili albo świadomie potwierdzić, że to zamierzone.

### P3

**F22 [KOD] P3, heurystyka 6. Dok na telefonie: nieaktywne pozycje to same ikony.**
- Gdzie: `components/Shell.js:75-77`, `app/globals.css:95-98`.
- Etykieta widoczna tylko przy aktywnej pozycji. Tarcza (admin) i sylwetka (profil) nie są oczywiste dla pierwszaka. Awatar w nagłówku (`:84`) to druga ścieżka do Profilu.
- Poprawka: małe etykiety pod ikonami we wszystkich 3 pozycjach albo usunąć duplikat awatara na telefonie.

**F23 [KOD] P3, heurystyka 4 (dostępność). Zakładki `role="tablist"` bez klawiszologii.**
- Gdzie: `app/page.js:419-425`, `components/AdminSwitches.js:28-35,46-49`.
- Brak strzałek i `tabpanel`, więc wzorzec ARIA obiecuje więcej, niż robi.
- Poprawka: dodać strzałki i `aria-controls`, albo zdjąć role i zostawić przyciski z `aria-pressed`.

**F24 [KOD] P3. Błąd w inicjałach: regex `/s+/` zamiast `/\s+/`.** (potwierdzone w kodzie)
- Gdzie: `components/ProfileTrainings.js:10`.
- Dzieli po literze „s”, więc „Sebastian” daje „E”.
- Poprawka: `/\s+/`.

**F25 [KOD] P3, heurystyka 2. Na sztywno wpisane „20:00” i „19:30”.**
- Gdzie: `app/admin/page.js:870` (modal gracza), `:684` (WeeklyCard).
- Admin może zmienić godziny pojedynczego treningu (`admin_set_session_times`, `:213-228`), wtedy modal pokazuje godzinę, której nie było.
- Poprawka: brać czas z `startsAt` i `duration_min`.

**F26 [KOD] P3, heurystyka 2/4. Rozjazd terminologii i skróty.**
- Gdzie: „Dodaj powiadomienie” i „Powiadomienie do treningu” (`app/admin/page.js:273,302`) kontra „Notatka od administratora” (`app/page.js:94`) kontra „Notatka na karcie treningu” (`app/admin/page.js:692`). Skróty „Zapł.” i „Nieob.” (`:371-374`).
- Poprawka: jedno słowo (CONTEXT.md: „notatka”) i pełne etykiety tam, gdzie jest miejsce.

**F27 [WIZ] P3, heurystyka 5. „Nie pamiętasz hasła?” ma cel dotykowy 124×16 px.**
- Gdzie: `app/login/login.css:26-27,36`. Pomiar w przeglądarce: 124×16.
- „Pokaż” (33×14) ma powiększenie przez `::after` (`login.css:42`), a link resetu nie.
- Poprawka: ten sam trik `::after` albo `min-height:44px`.

**F28 [WIZ] P3, heurystyka 6. Placeholder „. . .” i etykiety 11 px na logowaniu.**
- Gdzie: `app/login/page.js:75,84`, `login.css:34`.
- Placeholder nie niesie informacji, a etykiety 11 px są drobne przy polu 16 px.
- Poprawka: placeholder „imie@example.pl” i etykiety 13–14 px.

**F29 [KOD] P3, heurystyka 10. `/zaproszenie`: przycisk zablokowany bez wyjaśnienia reguł nicka.**
- Gdzie: `app/zaproszenie/page.js:124,138`.
- Hasło ma wskazówkę „Co najmniej 8 znaków”, nick (2–30 znaków) nie ma żadnej, a przycisk po prostu jest szary.
- Poprawka: wskazówka pod polem nicka w tym samym stylu.

**F30 [KOD] P3, heurystyka 8. Układ zakładek admina.**
- Gdzie: `app/admin/page.js:1294` (BLIK w „Zarządzaj treningami”), `:1162` (`GuestsSection` pod listą użytkowników).
- Numer BLIK to ustawienie płatności, nie zarządzanie terminami. Goście wydłużają scroll „Użytkowników”.
- Poprawka: BLIK do „Użytkowników” lub osobnej zakładki „Rozliczenia”. Gości zwinąć za nagłówkiem.

**F31 [KOD] P3, heurystyka 9. `minLength={8}` na polu hasła przy logowaniu.**
- Gdzie: `app/login/page.js:83`.
- Natywna walidacja blokuje próbę logowania, jeśli ktoś ma starsze, krótsze hasło.
- Poprawka: zostawić `minLength` tylko przy ustawianiu hasła.

## Wyniki detektora (przegląd B)
Skan: 19 plików markupu w `app` i `components` (26 z importowanym CSS).
- `bounce-easing` (advisory): `app/globals.css:19` (`cubic-bezier(.3, 1.3, .5, 1)`) i `app/training.css:200` (`animation: var(--spring)`). Sprężyna z przeskokiem to świadomy wybór ruchu.
- Skan stron (tryb zastępczy, bo nakładka w przeglądarce się nie wykonała przez limit kart):
  - `/login` 390 px: `buried-raster` na `#grain` (ziarno 5%, zamierzone) i `tight-leading` (`span:nth-of-type(2)`, line-height 1,27× zamiast 1,3×, prawdopodobnie prawdziwe).
  - `/login` 1280 px: tylko `buried-raster` na `#grain`.
  - `/reset` 390 px: `buried-raster` i `nested-cards` na `p.msg` (do ręcznego sprawdzenia).
  - `/zaproszenie` 390 px: `buried-raster`.
- Reguła `cream-palette` nie wystąpiła w żadnym skanie.

## Persona red flags
- **Casey (telefon, zdekoncentrowany):** formularz poniżej zgięcia (F1), kosz 32 px (F4), lista nieświeża po powrocie na kartę (F2), cichy zapis kosztu na `blur` (F18).
- **Jordan (pierwszak):** ikony w doku bez etykiet (F22), skróty „Zapł.” i „Nieob.” (F26), zablokowany przycisk bez wyjaśnienia (F6), ślepy zaułek na `/reset` (F11).
- **Sam (czytnik ekranu / klawiatura):** podwójna negacja `aria-label` plus `aria-pressed` (F16), modale bez Esc i fokusu (F15), `tablist` bez strzałek (F23), kontrast po wygaszeniu (F20), tekst poniżej 12 px (F17).
- **Gracz na telefonie tuż przed treningiem (19:20, w drodze na salę):** nieświeża lista (F2), termin „zamknięcie 19:30” w 11 px (F7), brak informacji o awansie (F3), „wypisz się” zablokowany z przyczyną tylko w `title` (F6), brak numeru miejsca w odznace (F8).
- **Administrator rozliczający (po treningu, jednym kciukiem):** brak filtra zaległości (F10), 12 wierszy po 3 małe cele z kosztownym „Usuń” obok (F4, F17), „Zablokuj” bez potwierdzenia (F5), cichy zapis kosztu (F18), dół ekranu zajęty przez dwa paski (F19).

## Pytania do rozważenia
1. Po co użytkownikowi, który loguje się raz na kilka tygodni, hero z cytatem? Czy ten ekran ma budować klimat grupy, czy wpuścić do aplikacji w kilka sekund?
2. Jeśli SIATA zastępuje czat, dlaczego nie robi tego, co czat robił najlepiej: „ktoś się wypisał, wchodzisz”?
3. Czy stos kółek (dobry pomysł) może być też wejściem do listy, żeby gracz nie szukał siebie w 12 wierszach?
4. Czy administrator potrzebuje 45 kontrolek naraz, czy trzech trybów: „przed treningiem”, „po treningu, rozlicz”, „zarządzaj grupą”?
5. Czy gracze mają widzieć wydatki innych w oknie gracza (F21)? Kto o tym zdecydował i czy wszyscy wiedzą?
6. Co się stanie, gdy dwóch adminów jednocześnie rozlicza ten sam trening? Brak odświeżania (F2) oznacza, że ostatni zapis wygrywa po cichu (`useRoster.patch`). Czy to zamierzone?
