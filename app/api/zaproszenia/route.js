import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { supabaseAdmin } from '../../../lib/supabaseAdmin';

export const dynamic = 'force-dynamic';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const fail = (error, status) => NextResponse.json({ error }, { status });

// Zaproszenia może tworzyć wyłącznie konto admina o adresie z ZAPROSZENIA_ADMIN_EMAIL
// (zmienna serwera, kilka adresów po przecinku). Bez zmiennej nikt nie ma dostępu.
function allowedEmails() {
  return (process.env.ZAPROSZENIA_ADMIN_EMAIL || '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
}

// Zwraca { admin } albo { res } z gotową odpowiedzią błędu.
async function authorize(req) {
  const admin = supabaseAdmin();
  if (!admin) return { res: fail('Zaproszenia nie są jeszcze skonfigurowane na serwerze.', 503) };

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
  return { admin };
}

// GET /api/zaproszenia  → 200 { ok: true } gdy wywołujący może zapraszać (panel używa tego do pokazania sekcji)
export async function GET(req) {
  const { res } = await authorize(req);
  return res || NextResponse.json({ ok: true });
}

// POST /api/zaproszenia  { email, tryb: 'email' | 'link' }
// Nagłówek: Authorization: Bearer <access_token zalogowanego admina>
export async function POST(req) {
  const { admin, res } = await authorize(req);
  if (res) return res;

  let body;
  try { body = await req.json(); } catch { return fail('Nieprawidłowe dane.', 400); }
  const email = String(body?.email || '').trim().toLowerCase();
  const tryb = body?.tryb === 'link' ? 'link' : 'email';
  if (!EMAIL.test(email) || email.length > 254) return fail('Podaj poprawny adres e-mail.', 400);

  const redirectTo = `${new URL(req.url).origin}/zaproszenie`;

  if (tryb === 'email') {
    const { error } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo });
    if (error) return fail(mapError(error), 400);
    return NextResponse.json({ ok: true, tryb });
  }

  const { data, error } = await admin.auth.admin.generateLink({ type: 'invite', email, options: { redirectTo } });
  if (error) return fail(mapError(error), 400);
  return NextResponse.json({ ok: true, tryb, link: data?.properties?.action_link });
}

function mapError(error) {
  const m = String(error.message || '');
  if (/already (been )?registered|already exists/i.test(m)) return 'Konto z tym adresem e-mail już istnieje.';
  if (/rate limit/i.test(m)) return 'Za dużo wiadomości w krótkim czasie. Spróbuj za chwilę.';
  return 'Nie udało się utworzyć zaproszenia.';
}
