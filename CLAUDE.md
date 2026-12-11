# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

SIATA is a small Polish-language web app for signing up to a volleyball group's weekly trainings (Monday and Tuesday, 20:00–21:30). It is a Next.js 16 App Router app (Turbopack, no `next.config`, React 19, plain JavaScript, no TypeScript) backed entirely by Supabase (auth + Postgres), called directly from the browser. All user-facing text is Polish; keep new copy in Polish.

Before starting work, read `docs/POSTEP.md` (current progress and open tasks), `CONTEXT.md` (domain glossary) and `docs/adr/` (decisions).

## Commands

```bash
npm install
npm run dev     # local dev server
npm run build   # production build (the only automated check available)
npm start       # serve the production build
```

There is no test suite, linter, or formatter configured. Use `npm run build` to catch compile errors.

Required env vars (in `.env.local`, git-ignored): `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. For invitations also the server-only `SUPABASE_SERVICE_ROLE_KEY` (never `NEXT_PUBLIC_`, never committed) and `ZAPROSZENIA_ADMIN_EMAIL` (comma-separated e-mails of the only accounts allowed to invite).

## Architecture

- **Almost everything is client-side.** Every page and `components/Shell.js` start with `'use client'`. There are no server actions or middleware; data access goes through the single browser client in `lib/supabase.js`. The only server code is `app/api/zaproszenia/route.js` (admin invitations, uses `lib/supabaseAdmin.js` and the secret `SUPABASE_SERVICE_ROLE_KEY`; see ADR 0018). Authorization therefore depends on Supabase row-level security, not on app code.
- **`components/Shell.js`** wraps every page (mounted in `app/layout.js`). It owns auth state and exposes it via `useAuth()` → `{ session, profile }`. `session` is `undefined` while loading, `null` when signed out; pages rely on this distinction (e.g. `app/page.js` redirects to `/login` only when `session === null`). `profile` is the row from `profiles` for the signed-in user. Shell also renders the header and the animated canvas background.
- **Routes:** `/` (training list, `app/page.js`), `/login` (login / forgot-password; sign-up is invite-only), `/zaproszenie` (invited user picks nick and password), `/reset` (set new password after the Supabase recovery email redirect).

### Supabase data model (as used by the frontend)

- `profiles` (`id` = auth user id, `nick`). Registration passes `nick` as auth user metadata; the profile row is presumably created by a DB trigger (not in this repo). RPC `nick_available(p_nick)` checks nick uniqueness before sign-up.
- `sessions`: one row per training (`starts_at`, `signup_opens_at`, `signup_closes_at`, `max_spots`, `status` ∈ `open` / `closed` / `cancelled`, `note`, `cancel_reason`, `cost`).
- `signups`: (`session_id`, `user_id` or `guest_name` + `added_by_nick`, `signed_at`, `left_at`). Active signups have `left_at IS NULL`. The main list vs. reserve list is derived client-side: active signups ordered by `signed_at`, the first `max_spots` are main, the rest are reserve.

The database schema, RLS policies, and SQL functions live outside this repo (copies of changed functions are in `supabase/migrations/`, decisions in `docs/adr/`). Signing up and leaving go through RPCs `sign_up(p_session uuid)` → `{position, reserve}` and `leave_session(p_session uuid)` → `{was_main, hours_before}`; they enforce the 30-minute deadline and the 5-person reserve limit and raise Polish error messages, which the UI shows as-is. Do not guess other RPC names or arguments.

### Conventions

- All dates are displayed in `Europe/Warsaw` via `Intl.DateTimeFormat` (see helpers at the top of `app/page.js`); training duration is hard-coded as 90 minutes.
- Styling is plain global CSS (no Tailwind/CSS modules): design tokens as CSS variables in `app/globals.css`, with a dark theme by default (`data-theme="dark"` on `<html>`) and a `[data-theme=light]` override. Page-specific styles are in `app/training.css` and `app/login/login.css`. Fonts (Unbounded, Lexend, Faster One) are self-hosted TTF files in `app/fonts/` loaded via `next/font/local` (so builds do not need Google Fonts), exposed as CSS variables `--f-unb`, `--f-lex`, `--f-fast`.
- Supabase auth error messages are mapped to Polish in the `MAP` object in `app/login/page.js`.
