import { NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../lib/supabaseAdmin';

export const dynamic = 'force-dynamic';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const fail = (error, status) => NextResponse.json({ error }, { status });

// POST /api/zaproszenia  { email, tryb: 'email' | 'link' }
// Nagłówek: Authorization: Bearer <access_token zalogowanego admina>
export async function POST(req) {
  const admin = supabaseAdmin();
  if (!admin) return fail('Zaproszenia nie są jeszcze skonfigurowane na serwerze.', 503);

  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return fail('Brak autoryzacji.', 401);
  const { data: u, error: uErr } = await admin.auth.getUser(token);
  if (uErr || !u?.user) return fail('Sesja wygasła. Zaloguj się ponownie.', 401);

  const { data: me } = await admin.from('profiles').select('role, blocked').eq('id', u.user.id).single();
  if (!me || me.role !== 'admin' || me.blocked) return fail('Brak uprawnień.', 403);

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
