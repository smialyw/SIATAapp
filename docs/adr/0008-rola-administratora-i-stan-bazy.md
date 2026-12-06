# 0008. Rola administratora i stan bazy (odczyt 2026-12-06)

Status: przyjęta (opis stanu faktycznego) + lista rozbieżności do poprawienia

## Context
Baza Supabase (projekt SIATA) została odczytana przez konektor. Schemat, RLS
i funkcje SQL są poza tym repo, więc ten ADR jest ich opisem.

## Decision (stan faktyczny, który przyjmujemy)
- Administrator: `profiles.role = 'admin'` (domyślnie `'user'`), plus
  `profiles.blocked`. Funkcja `is_admin()` sprawdza rolę i brak blokady.
  Role zmienia się przez `admin_set_role(p_user, p_role)`.
- Zapisy i wypisy idą wyłącznie przez funkcje (brak polityk INSERT na `signups`):
  `sign_up(p_session)` i `leave_session(p_session)`, obie zwracają `jsonb`.
- Akcje administratora: `admin_add_guest(p_session, p_name)`,
  `admin_remove_signup(p_signup)`, `admin_set_blocked`, `admin_set_role`.
  Administrator może też aktualizować `sessions`, `settings`, `signups`
  (kolumny m.in. `absent`, `paid`, `amount`, `status`, `cost`, `cancel_reason`).
- `settings` (jeden wiersz): `max_spots = 12`, `cost_mon = 100`, `cost_tue = 90`.
- `signups` ma już `absent`, `paid`, `amount`, `removed_by_admin`,
  `left_from_main`, `hours_before_left`.

## Rozbieżności względem ADR 0001–0007 (do poprawienia w bazie)
1. **Wypisanie (ADR 0002)** (poprawione 2026-12-06, migracja `supabase/migrations/20261206_leave_session_deadline.sql`): `leave_session` nie ma terminu 30 minut. Pozwala
   wypisać się zawsze i tylko oznacza „późne” wypisanie poniżej 6 h przed startem.
2. **Limit rezerwy (ADR 0005):** poprawione 2026-12-06 (`supabase/migrations/20261206_sign_up_reserve_limit.sql`): przy 17 zapisach `sign_up` odpowiada „Brak miejsc - lista rezerwowych jest pełna.”
3. **Goście (ADR 0007):** poprawione 2026-12-06 (`supabase/migrations/20261206_admin_add_guest_reserve.sql`): gość może trafić na rezerwę do limitu 12 + 5. Gdy obie listy są pełne, administrator najpierw usuwa gracza przez `admin_remove_signup`, które działa na dowolnym zapisie z listy głównej lub rezerwowej. Brakuje jeszcze przycisku „Usuń” w aplikacji.
   pełna, więc nie da się dopisać gościa na rezerwę.
4. **Otwarcie zapisów (ADR 0003):** poprawione 2026-12-06 (`supabase/migrations/20261206_tuesday_signup_opens_thursday.sql`): `generate_sessions` liczy otwarcie jako dzień treningu − 5 dni (poniedziałek → środa, wtorek → czwartek), a 3 istniejące wtorkowe terminy zostały przestawione.
5. **Dodawanie treningów (ADR 0004):** istnieje `generate_sessions(p_weeks default 3)`,
   które tworzy poniedziałki i wtorki automatycznie. Nie jest dostępne dla
   `authenticated`, więc nikt nie wybiera terminów z aplikacji.
6. **Obecność (ADR 0006):** kolumna `absent` już istnieje, nie trzeba jej dodawać.
   Nie ma jeszcze funkcji ani widoku liczącego kwotę na osobę.
7. **Status `closed`:** `sign_up` blokuje zapis przy statusie innym niż `open`,
   więc działa jako ręczne wstrzymanie zapisów (zgodnie z założeniem w ADR 0003).
