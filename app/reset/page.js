'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../components/Shell';
import { supabase } from '../../lib/supabase';

export default function Reset() {
  const { session } = useAuth();
  const router = useRouter();
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);

  async function submit(e) {
    e.preventDefault(); setErr('');
    const { error } = await supabase.auth.updateUser({ password: pw });
    if (error) return setErr(error.message);
    setDone(true); setTimeout(() => router.push('/'), 1500);
  }

  return (
    <section className="card narrow">
      <h1 style={{ fontSize: 22, lineHeight: '28px' }}>Nowe hasło</h1>
      {session === undefined ? <p className="tv">Sprawdzam link…</p>
        : !session ? <p className="msg">Link wygasł lub jest nieprawidłowy. Poproś o nowy na stronie logowania.</p>
        : done ? <p className="msg">Hasło zostało zmienione.</p>
        : (
          <form onSubmit={submit}>
            <input className="field" type="password" required minLength={8} placeholder="Nowe hasło (min. 8 znaków)"
              value={pw} onChange={(e) => setPw(e.target.value)} aria-label="Nowe hasło" />
            {err && <p className="msg">{err}</p>}
            <button className="btn s">Zapisz hasło</button>
          </form>
        )}
    </section>
  );
}
