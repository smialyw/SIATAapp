import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { supabaseAdmin } from './supabaseAdmin';

// Wspólne sprawdzenie „konta właściciela” dla endpointów serwerowych (zaproszenia, nadawanie roli admina).
// Przechodzi tylko niezablokowany admin, którego e-mail jest w ZAPROSZENIA_ADMIN_EMAIL
// (zmienna serwera na Vercelu, kilka adresów po przecinku). Bez zmiennej nikt nie ma dostępu.
export const fail = (error, status) => NextResponse.json({ error }, { status });

function allowedEmails() {
  return (process.env.ZAPROSZENIA_ADMIN_EMAIL || '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
}

// Zwraca { admin, userId } albo { res } z gotową odpowiedzią błędu.
export async function authorizeOwner(req, notReady = 'Funkcja nie jest jeszcze skonfigurowana na serwerze.') {
  const admin = supabaseAdmin();
  if (!admin) return { res: fail(notReady, 503) };

  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return { res: fail('Brak autoryzacji.', 401) };
  const { data: u, error: uErr } = await admin.auth.getUser(token);
  if (uErr || !u?.user) return { res: fail('Sesja wygasła. Zaloguj się ponownie.', 401) };

  // Powód w komunikacie pomaga ustawić konfigurację; wywołujący jest tu już zalogowany.
  // Rolę czytamy w imieniu zalogowanego (jego token, RLS): rola serwisowa nie ma SELECT na profiles.
  const asUser = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: me, error: pErr } = await asUser.from('profiles').select('role, blocked').eq('id', u.user.id).single();
  if (pErr || !me) return { res: fail('Brak uprawnień: nie udało się odczytać profilu konta.', 403) };
  if (me.role !== 'admin' || me.blocked) return { res: fail('Brak uprawnień: konto nie jest aktywnym adminem.', 403) };
  const list = allowedEmails();
  if (!list.length) return { res: fail('Brak uprawnień: na serwerze nie ma ustawionej zmiennej ZAPROSZENIA_ADMIN_EMAIL.', 403) };
  if (!list.includes(String(u.user.email || '').toLowerCase())) return { res: fail('Brak uprawnień: adres tego konta nie jest na liście ZAPROSZENIA_ADMIN_EMAIL.', 403) };
  return { admin, userId: u.user.id };
}
