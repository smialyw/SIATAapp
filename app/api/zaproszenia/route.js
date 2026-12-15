import { NextResponse } from 'next/server';
import { authorizeOwner, fail } from '../../../lib/ownerAuth';

export const dynamic = 'force-dynamic';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Zaproszenia może tworzyć wyłącznie konto właściciela (admin o adresie z ZAPROSZENIA_ADMIN_EMAIL, patrz lib/ownerAuth.js).
const authorize = (req) => authorizeOwner(req, 'Zaproszenia nie są jeszcze skonfigurowane na serwerze.');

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
