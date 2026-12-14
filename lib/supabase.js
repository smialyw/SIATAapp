import { createClient } from '@supabase/supabase-js';

// Link „Resetuj hasło” z maila kończy się fragmentem #...&type=recovery. supabase-js czyści ten fragment
// zaraz po utworzeniu klienta, a zdarzenie PASSWORD_RECOVERY może przyjść, zanim ktokolwiek je nasłuchuje.
// Dlatego sprawdzamy adres tutaj, przed createClient, i zapamiętujemy to na czas karty.
export const recoveryFromUrl = typeof window !== 'undefined' && /(^#|&)type=recovery(&|$)/.test(window.location.hash);
if (recoveryFromUrl) sessionStorage.setItem('siata-recovery', '1');

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
);
