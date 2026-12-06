-- Zastosowane przez konektor Supabase (weekly_training_template + weekly_sessions_cron).
-- Poniedziałek i wtorek to dwa cykliczne treningi; ich ustawienia (koszt, lokalizacja, notatka) są w public.settings.
alter table public.settings
  add column if not exists location_mon text, add column if not exists location_tue text,
  add column if not exists note_mon text, add column if not exists note_tue text;
-- generate_sessions(p_weeks): kopiuje koszt/lokalizację/notatkę z settings do nowych terminów (on conflict do nothing).
-- admin_save_weekly(p_day, p_cost, p_location, p_note): admin zapisuje wzór i nadpisuje przyszłe terminy tego dnia.
-- pg_cron: 'siata-generate-sessions', codziennie 03:00 UTC => select public.generate_sessions(4);
