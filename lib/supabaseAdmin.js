import { createClient } from '@supabase/supabase-js';

// Klient z kluczem serwisowym. Omija RLS, więc wolno go używać wyłącznie
// po stronie serwera (route handlery), nigdy w komponentach 'use client'.
export function supabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
