# 0019. Nadawanie roli admina tylko przez konto właściciela

Status: przyjęte

## Kontekst
Rolę admina (`profiles.role`) dało się zmienić funkcją `admin_set_role`, którą mógł wywołać z przeglądarki każdy admin. W aplikacji nie było do tego przycisku. Właściciel chce nadawać i odbierać admina z panelu, ale tak, żeby nie mógł tego zrobić nikt inny.

## Decyzja
- Panel → Użytkownicy → okno gracza: w stopce sekcja „Uprawnienia” z przyciskiem „nadaj admina” / „odbierz admina” i potwierdzeniem w tym samym miejscu. Widzi ją tylko konto właściciela (ten sam warunek co „Zaproś osobę”, `GET /api/zaproszenia`). Własnej roli nie da się zmienić.
- Zmianę robi endpoint `POST /api/uprawnienia { user, role }`. Sprawdza token, czy wywołujący jest niezablokowanym adminem i czy jego e-mail jest na liście `ZAPROSZENIA_ADMIN_EMAIL` (wspólny kod w `lib/ownerAuth.js`), dopiero potem woła bazę kluczem serwisowym.
- W bazie nowa funkcja `owner_set_role(p_user, p_role, p_by)` (`security definer`), wykonywalna tylko przez `service_role`. `admin_set_role` traci `EXECUTE` dla `authenticated`, więc zwykły admin nie zmieni roli z przeglądarki. Migracja: `supabase/migrations/20261215_owner_set_role.sql`.

## Konsekwencje
- Kolejnego właściciela dodaje się, dopisując jego e-mail do `ZAPROSZENIA_ADMIN_EMAIL` na Vercelu (i redeploy).
- Trigger `grant_admin_by_email` nadal nadaje admina kontu z adresem wpisanym w funkcji przy zmianie e-maila lub jego potwierdzeniu.
