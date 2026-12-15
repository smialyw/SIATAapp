import { NextResponse } from 'next/server';
import { authorizeOwner, fail } from '../../../lib/ownerAuth';

export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// POST /api/uprawnienia  { user: uuid, role: 'admin' | 'user' }
// Nagłówek: Authorization: Bearer <access_token zalogowanego właściciela>
// Rolę zmienia tylko konto z ZAPROSZENIA_ADMIN_EMAIL (ADR 0019). Funkcja owner_set_role w bazie
// jest wykonywalna wyłącznie kluczem serwisowym, więc zwykły admin nie wywoła jej z przeglądarki.
export async function POST(req) {
  const { admin, userId, res } = await authorizeOwner(req, 'Nadawanie uprawnień nie jest jeszcze skonfigurowane na serwerze.');
  if (res) return res;

  let body;
  try { body = await req.json(); } catch { return fail('Nieprawidłowe dane.', 400); }
  const user = String(body?.user || '');
  const role = body?.role;
  if (!UUID.test(user)) return fail('Nieprawidłowy gracz.', 400);
  if (role !== 'admin' && role !== 'user') return fail('Nieznana rola.', 400);
  if (user === userId) return fail('Nie możesz zmienić własnej roli.', 400);

  const { data, error } = await admin.rpc('owner_set_role', { p_user: user, p_role: role, p_by: userId });
  if (error) {
    if (/Could not find the function|does not exist|permission denied/i.test(error.message || '')) {
      return fail('Brakuje funkcji owner_set_role w bazie (migracja 20261215_owner_set_role.sql).', 503);
    }
    return fail(error.message || 'Nie udało się zmienić roli.', 400);
  }
  return NextResponse.json({ ok: true, role, nick: data });
}
