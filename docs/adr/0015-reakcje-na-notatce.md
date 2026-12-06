# 0015. Reakcje emoji na informacji o treningu

Status: odrzucona (2026-12-06). Interfejs wycofany (PR #27), tabela `note_reactions` usunięta (`20261206_drop_note_reactions.sql`)

## Context
Administrator zostawia notatkę do treningu (np. „proszę zabrać głośnik”), widoczną
w oknie „informacja o treningu”. Gracze chcą na nią szybko odpowiedzieć, jak
reakcją na wiadomość w Messengerze, bez pisania komentarzy.

## Decision
- Stały, mały zestaw emoji: 👍 ❤️ 😂 😮 🔥 🏐.
- Każdy zalogowany, niezablokowany użytkownik może dać każdy emoji raz; może dać
  kilka różnych. Ponowne kliknięcie cofa reakcję.
- Przy każdym emoji widać licznik. Pod przyciskami okno pokazuje, kto zareagował
  (ksywki przy każdym emoji); po najechaniu na przycisk lista pojawia się też
  w podpowiedzi.
- Reakcje są przypięte do konkretnego terminu (`session_id`), a nie do treści
  notatki. Cykliczne tworzenie terminów kopiuje notatkę do każdego terminu, ale
  nowy termin zaczyna bez reakcji. Zmiana treści notatki przez administratora
  nie kasuje reakcji. Usunięcie terminu usuwa jego reakcje.
- Reakcje są dostępne tylko w oknie, gdy termin ma notatkę lub powód odwołania.

## Consequences
- Baza: tabela `note_reactions` (klucz `session_id, user_id, emoji`, CHECK na
  zestaw emoji) z RLS: odczyt dla niezablokowanych, dodawanie i usuwanie tylko
  własnych reakcji, zablokowane konto nic nie zmienia
  (migracja `20261206_note_reactions.sql`).
- Aplikacja zapisuje i usuwa wiersze bezpośrednio przez Supabase (bez RPC).
- Otwarte: czy pokazywać skrót reakcji na pasku INFO na karcie treningu.
