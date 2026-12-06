# 0014. Awatary użytkowników

Status: przyjęte

## Decyzja
- Każdy użytkownik może ustawić zdjęcie profilowe (ołówek przy awatarze na stronie Profil). Zdjęcie widać w nagłówku, na liście zapisanych i w profilu.
- Dozwolone tylko JPG i PNG. Aplikacja sprawdza rozszerzenie, typ MIME i sygnaturę pliku, limit wejścia 5 MB i 40 mln pikseli.
- Obraz jest dekodowany i zapisywany od nowa jako kwadratowy JPEG 256×256 (jakość 85%, w razie potrzeby niżej), co usuwa metadane (EXIF/GPS) i wszelkie dodatki w pliku. Wynik ma zwykle kilkadziesiąt KB.
- Baza: publiczny bucket `avatars` (limit 256 KB, tylko `image/jpeg` i `image/png`); polityki pozwalają zalogowanemu, niezablokowanemu użytkownikowi zapisywać wyłącznie `<jego_id>/avatar.jpg`. `profiles.avatar_url` ma ograniczenie CHECK: tylko adres własnego pliku z tego bucketu.
- Użytkownik może usunąć zdjęcie (wraca widok z inicjałami).

## Konsekwencje
Zdjęcia są publiczne dla każdego, kto zna adres (id użytkownika w ścieżce). Nie wgrywamy żadnych innych formatów (GIF, SVG, WebP).
