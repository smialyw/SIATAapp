# SIATA – słownik domeny (glossary)

Living glossary for the SIATA app. Terms are added and sharpened during design
interviews; decisions with lasting consequences go to `docs/adr/`.
Status: **seeded from the code**, not yet confirmed with the owner.

| Termin (PL, w UI) | Term (code) | Meaning | Status |
|---|---|---|---|
| Trening | `sessions` row | One scheduled volleyball training (Mon/Tue 20:00–21:30, Europe/Warsaw). Added manually by an administrator, who picks a Monday or Tuesday from the next 4 weeks (ADR 0004). | confirmed |
| Zapis | `signups` row | A person's place on a training's list. Active while `left_at IS NULL`. | seeded |
| Okno zapisów | `signup_opens_at` … `signup_closes_at` | Time range in which signing up **and signing out** is allowed. Opens Wed 00:00 for Monday, Thu 00:00 for Tuesday (previous week, Warsaw time); closes 30 min before start. See ADR 0002, 0003. | confirmed |
| Lista główna | derived | First 12 active signups by `signed_at` (`max_spots` is always 12, ADR 0005). | confirmed |
| Lista rezerwowa | derived | Active signups beyond the main list, in `signed_at` order. At most 5; further signups are refused (ADR 0005). | confirmed |
| Awans z rezerwy | derived | When a main-list person leaves, the first reserve person moves up automatically. Player sees an in-app message; no emails (ADR 0001, 0010). | confirmed |
| Gość | `guest_name` + `added_by_nick` | Person without an account, added only by an administrator (no per-admin limit). Takes the first free place, main list or reserve. Pays like everyone else (ADR 0006, 0007). | confirmed |
| Odwołany | `status = cancelled` | Training will not happen; `cancel_reason` explains why. | seeded |
| Zapisy zamknięte | derived from `signup_closes_at` | Shown on the training card from 19:30 (30 min before start). Purely time-based; there is no manual closing. Only statuses `open` and `cancelled` are used; `closed` is not. | confirmed |
| Wypisanie | sets `left_at` | A player leaves a training. Allowed until the window closes (30 min before start). See ADR 0002. | confirmed |
| Administrator | unknown | Adds trainings (ADR 0004), adds guests (ADR 0007), marks absences (ADR 0006) and can manually edit main and reserve lists, including when the training is closed. Stored as `profiles.role = 'admin'`, checked by `is_admin()` (ADR 0008). | confirmed |
| Koszt | `cost` | Total cost of one training (e.g. 100 zł), set per training. Split among players present (ADR 0005). | confirmed |
| Obecny | `signups.absent` | A main-list player (incl. guests and promoted reserves) not marked absent after the training. Only they pay (ADR 0006). | confirmed |
| Kwota na osobę | derived | `cost` / number of present main-list players, recalculated live (ADR 0006). | confirmed |

## Known ambiguities

- **"session"** means both a Supabase auth session (`useAuth().session`) and a
  training (`sessions` table). Candidate fix: call trainings "training" in code.
- **Wypisanie**: does leaving set `left_at` (soft delete)? ADR 0001 assumes yes.
