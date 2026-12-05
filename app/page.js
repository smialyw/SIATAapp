'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../components/Shell';
import { supabase } from '../lib/supabase';

const fmt = (iso) => new Date(iso).toLocaleString('pl-PL', {
  timeZone: 'Europe/Warsaw', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit',
});

export default function Home() {
  const { session, profile } = useAuth();
  const router = useRouter();
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => { if (session === null) router.replace('/login'); }, [session, router]);

  useEffect(() => {
    if (!session) return;
    supabase.from('sessions').select('id,starts_at,signup_opens_at,max_spots,status')
      .gte('starts_at', new Date().toISOString()).order('starts_at').limit(6)
      .then(({ data, error }) => (error ? setErr(error.message) : setRows(data)));
  }, [session]);

  if (!session) return null;
  return (
    <section className="card narrow" style={{ maxWidth: 560 }}>
      <h1 style={{ fontSize: 22, lineHeight: '28px' }}>Cześć, {profile?.nick || '…'}</h1>
      <p className="tv">Połączenie z bazą działa. Ekran zapisów dodamy w następnym etapie. Najbliższe terminy:</p>
      {err && <p className="msg">Błąd bazy: {err}</p>}
      {rows && (
        <ul className="plain">
          {rows.map((r) => (
            <li key={r.id}><span>{fmt(r.starts_at)}</span><span className="tv sm">limit {r.max_spots}</span></li>
          ))}
        </ul>
      )}
    </section>
  );
}
