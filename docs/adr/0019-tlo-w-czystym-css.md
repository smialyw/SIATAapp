# 0019. Tło w czystym CSS zamiast WebGL

Status: proponowane

## Kontekst
Tło rysował shader WebGL `GrainGradient` (`@paper-design/shaders-react`). Żeby nie obciążał słabszych komputerów i telefonów, domyślnie było nieruchome (klatka zapisana do obrazu), a ruch włączał się tylko w panelu `?diag`. Właściciel chciał tła żywego jak wygenerowany komponent WebGL2 „Wayglim”, ale bez obciążania komputerów.

## Decyzja
- `components/Background.js` renderuje `#bg` z bazowym kolorem motywu i dwoma wygiętymi łukami światła (wycinki miękkiego pierścienia z `radial-gradient` i maski) oraz jedną miękką smugą. Kolory z `siata_design_system.md`, zmieniane przez `[data-theme]` w `app/globals.css`.
- Łuki i smuga dryfują (22–32 s na cykl, kilka punktów pośrednich, w tę i z powrotem) wyłącznie animacją `transform`, którą składa karta graficzna. Nie ma płótna, shadera ani pętli `requestAnimationFrame`.
- Ruch zatrzymuje się przy `prefers-reduced-motion`, w ukrytej karcie i przy włączonym oszczędzaniu danych.
- Ziarno zostaje osobną warstwą `#grain` (statyczny PNG).
- Panel `?diag` ma przełącznik „wyłącz: Ruch tła” zamiast „włącz: Ruchome tło”.
- Zależność `@paper-design/shaders-react` usunięta.

## Konsekwencje
- Brak światła podążającego za kursorem i ostrych, „świetlnych” smug z WebGL.
- Szklane karty z `backdrop-filter` przeliczają rozmycie w każdej klatce ruchu tła. Na słabym telefonie warto to sprawdzić w `?diag` (przełącznik „Ruch tła”).
