# SIATA – słownik domeny (glossary)

Living glossary for the SIATA app. Terms are added and sharpened during design
interviews; decisions with lasting consequences go to `docs/adr/`.
Status: **seeded from the code**, not yet confirmed with the owner.

| Termin (PL, w UI) | Term (code) | Meaning | Status |
|---|---|---|---|
| Trening | `sessions` row | One scheduled volleyball training (Mon/Tue 20:00–21:30, Europe/Warsaw). Added manually by an administrator, who picks a Monday or Tuesday from the next 4 weeks (ADR 0004). | confirmed |
| Zapis | `signups` row | A person's place on a training's list. Active while `left_at IS NULL`. | seeded |
| Okno zapisów | `signup_opens_at` … `signup_closes_at` | Time range in which signing up **and signing out** is allowed. Opens Wed 00:00 for Monday, Thu 00:00 for Tuesday (previous week, Warsaw time); closes 30 min before start. See ADR 0002, 0003. | confirmed |
| Lista główna | derived | First `max_spots` active signups by `signed_at`. | seeded |
| Lista rezerwowa | derived | Active signups beyond `max_spots`, in `signed_at` order. | seeded |
| Awans z rezerwy | derived | When a main-list person leaves, the first reserve person moves up automatically. No email yet (planned). See ADR 0001. | confirmed |
| Gość | `guest_name` + `added_by_nick` | Person without an account, added by a member. | seeded |
| Odwołany | `status = cancelled` | Training will not happen; `cancel_reason` explains why. | seeded |
| Zamknięty | `status = closed` | Signups closed by status, independent of the window. | seeded |
| Wypisanie | sets `left_at` | A player leaves a training. Allowed until the window closes (30 min before start). See ADR 0002. | confirmed |
| Administrator | unknown | Adds trainings (ADR 0004) and can manually edit main and reserve lists, including when the training is closed. Storage of the role is unknown. | confirmed, storage open |
| Koszt | `cost` | Price of a training. Fetched but not shown; meaning unknown. | open |

## Known ambiguities

- **"session"** means both a Supabase auth session (`useAuth().session`) and a
  training (`sessions` table). Candidate fix: call trainings "training" in code.
- **Zamknięty vs. status `closed`**: "zamknięty" = window has ended (ADR 0002). What the separate `status = closed` is for is still open.
- **Wypisanie**: does leaving set `left_at` (soft delete)? ADR 0001 assumes yes.
