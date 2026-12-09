# 0018. Rejestracja tylko z zaproszenia

Status: przyjęte

## Decyzja
- Publiczna rejestracja jest wyłączona (Supabase → Authentication → Sign In / Providers → „Allow new users to sign up” na wyłączone). Formularz rejestracji zniknął ze strony logowania.
- Konto powstaje tylko z jednorazowego zaproszenia utworzonego przez admina (panel → Użytkownicy → „Zaproś osobę”): wysyłką e-maila (`inviteUserByEmail`) albo samym linkiem do przekazania ręcznie (`generateLink` typu `invite`).
- Link prowadzi na `/zaproszenie`, gdzie osoba wybiera nazwę użytkownika i ustawia hasło. Nick trafia do `profiles` (użytkownik może zmieniać własny nick), hasło przez `auth.updateUser`.
- Zaproszenia obsługuje jedyny w aplikacji endpoint serwerowy `POST /api/zaproszenia`. Sprawdza token wywołującego i rolę admina w `profiles` (niezablokowany), dopiero potem używa klucza serwisowego.
- Zapraszać może tylko admin, którego adres e-mail jest na liście zmiennej serwera `ZAPROSZENIA_ADMIN_EMAIL` (adresy po przecinku). Bez tej zmiennej nikt nie ma dostępu. Sekcja w panelu pokazuje się tylko takiemu kontu (sprawdza to `GET /api/zaproszenia`). Adres nie jest zapisany w repozytorium.
- Klucz `SUPABASE_SERVICE_ROLE_KEY` jest tylko zmienną środowiskową serwera (Vercel i lokalny `.env.local`), bez prefiksu `NEXT_PUBLIC_`. Omija RLS, więc nie wolno go importować w komponentach `'use client'` ani zapisywać w repozytorium.
- Trigger `handle_new_user` bez zmian: gdy zaproszenie nie niesie nicku, tworzy go z adresu e-mail (z numerem przy kolizji).

## Konsekwencje
- Ważność linku ustawia Supabase globalnie („Email OTP expiration”, maks. 24 h), razem z resetem hasła.
- Skaner linków w poczcie może „zużyć” jednorazowy link przed użytkownikiem. Wtedy admin tworzy nowe zaproszenie.
- Wysyłka e-maili wymaga własnego SMTP (limit wbudowanego to 2 wiadomości na godzinę).
