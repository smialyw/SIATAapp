# 0010. Powiadomienie o awansie, płatności, blokada konta, brak maili

Status: przyjęta (2026-12-06)

## Context
Po ADR 0001–0009 zostały cztery otwarte tematy: jak gracz dowiaduje się o awansie
z rezerwy, czy aplikacja śledzi płatności, kto może blokować konta i czy
wysyłać maile.

## Decision
1. **Awans z rezerwy:** gdy gracz awansuje na listę główną, aplikacja pokazuje
   komunikat na środku ekranu: „Awansowałeś na listę główną. Szykuj się na grę.”
   (zastępuje wcześniejszy pomysł z dopiskiem na karcie, ADR 0001).
2. **Płatności:** administrator odhacza, kto zapłacił (kolumny `paid`, `amount`
   w `signups`). Widoki są już przygotowane w Google Stitch.
3. **Blokada konta:** administrator może zablokować gracza, wskazując jego
   **adres e-mail** (`admin_set_blocked`, `profiles.blocked`).
4. **Maile:** nie wysyłamy ich. Dotyczy też odwołania treningu. Wcześniejsza
   wzmianka o powiadomieniu mailowym (ADR 0001) przestaje obowiązywać.

## Consequences
- Komunikat o awansie musi wiedzieć, że gracz był wcześniej na rezerwie:
  aplikacja porównuje jego miejsce przy odświeżeniu listy (potrzebny zapamiętany
  poprzedni stan lub odświeżanie w tle).
- (Zrobione 2026-12-06: `admin_set_blocked_by_email`, migracja w `supabase/migrations`.)
- E-mail jest w `auth.users`, a nie w `profiles`. Do blokowania po e-mailu
  potrzebna jest funkcja administratora, która znajduje użytkownika po
  adresie (dziś `admin_set_blocked` przyjmuje tylko `p_user uuid`).
- Odwołanie treningu pokazuje powód tylko w aplikacji.
