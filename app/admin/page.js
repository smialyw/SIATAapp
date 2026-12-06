'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../components/Shell';
import { supabase } from '../../lib/supabase';
import './admin.css';

const WARSAW = 'Europe/Warsaw';

function label(iso) {
  const d = new Date(iso);
  const weekday = new Intl.DateTimeFormat('pl-PL', { timeZone: WARSAW, weekday: 'long' }).format(d);
  const date = new Intl.DateTimeFormat('pl-PL', { timeZone: WARSAW, day: 'numeric', month: 'long' }).format(d);
  return { weekday, date };
}

function plural(n) {
  if (n === 1) return 'trening';
  const last = n % 10;
  if (last >= 2 && last <= 4 && !(n % 100 >= 12 && n % 100 <= 14)) return 'treningi';
  return 'treningów';
}

function AddTrainings({ onAdded }) {
  const [weeks, setWeeks] = useState(4);
  const [mon, setMon] = useState(true);
  const [tue, setTue] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  async function add(event) {
    event.preventDefault();
    const days = [mon && 1, tue && 2].filter(Boolean);
    if (!days.length) { setError('Zaznacz poniedziałek, wtorek albo oba dni.'); return; }
    setBusy(true); setError(''); setMsg('');
    const { data, error: rpcError } = await supabase.rpc('admin_generate_sessions', { p_weeks: weeks, p_days: days });
    setBusy(false);
    if (rpcError) { setError(rpcError.message); return; }
    const n = Number(data) || 0;
    setMsg(n ? `Dodano ${n} ${plural(n)}.` : 'Brak nowych terminów, wszystkie już istnieją.');
    onAdded();
  }

  return (
    <form className="card admin-add" onSubmit={add}>
      <h2>Dodaj treningi</h2>
      <p className="tv sm">Terminy z najbliższych tygodni. Istniejące zostają bez zmian.</p>
      <div className="admin-checks">
        <label><input type="checkbox" checked={mon} onChange={(e) => setMon(e.target.checked)} /> Poniedziałki</label>
        <label><input type="checkbox" checked={tue} onChange={(e) => setTue(e.target.checked)} /> Wtorki</label>
      </div>
      <label className="admin-field">
        <span>Liczba tygodni</span>
        <select className="field" value={weeks} onChange={(e) => setWeeks(Number(e.target.value))}>
          {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </label>
      {error && <div className="msg" role="alert">{error}</div>}
      {msg && <div className="msg" role="status">{msg}</div>}
      <button className="btn s" type="submit" disabled={busy}>{busy ? 'Dodawanie…' : 'Dodaj treningi'}</button>
    </form>
  );
}

function TrainingEditor({ item, onChanged }) {
  const [cost, setCost] = useState(item.cost ?? '');
  const [location, setLocation] = useState(item.location ?? '');
  const [note, setNote] = useState(item.note ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  const cancelled = item.status === 'cancelled';
  const parts = label(item.starts_at);

  async function update(values, okText) {
    setBusy(true); setError(''); setSaved(false);
    const { error: updateError } = await supabase.from('sessions').update(values).eq('id', item.id);
    setBusy(false);
    if (updateError) { setError(updateError.message); return false; }
    if (okText) setSaved(true);
    onChanged();
    return true;
  }

  function save() {
    const numeric = cost === '' ? null : Number(cost);
    if (numeric !== null && (Number.isNaN(numeric) || numeric < 0)) { setError('Koszt musi być liczbą od zera.'); return; }
    update({ cost: numeric, location: location.trim() || null, note: note.trim() || null }, true);
  }

  async function confirmCancel() {
    const text = reason.trim();
    if (text.length < 3) return;
    if (await update({ status: 'cancelled', cancel_reason: text })) { setCancelOpen(false); setReason(''); }
  }

  return (
    <article className="card admin-training">
      <div className="admin-training-head">
        <div>
          <h3>{parts.weekday}</h3>
          <span className="tv sm">{parts.date} · 20:00–21:30</span>
        </div>
        <span className={`admin-pill ${cancelled ? "is-cancelled" : ""}`}>{cancelled ? 'Odwołany' : 'Aktywny'}</span>
      </div>

      {cancelled && <div className="msg">Powód odwołania: {item.cancel_reason}</div>}

      <label className="admin-field">
        <span>Koszt całego treningu (zł)</span>
        <input className="field" type="number" min="0" step="1" inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} />
      </label>
      <label className="admin-field">
        <span>Lokalizacja (adres sali)</span>
        <input className="field" type="text" maxLength={120} value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Np. ul. Sportowa 1, sala B" />
      </label>
      <label className="admin-field">
        <span>Notatka (pod ikonką „i”)</span>
        <textarea className="field" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>

      {error && <div className="msg" role="alert">{error}</div>}
      {saved && <div className="msg" role="status">Zapisano.</div>}

      <div className="admin-actions">
        {cancelled ? (
          <button className="btn g" type="button" disabled={busy} onClick={() => update({ status: 'open', cancel_reason: null })}>Przywróć trening</button>
        ) : (
          <button className="btn g" type="button" disabled={busy} onClick={() => setCancelOpen(true)}>Odwołaj trening</button>
        )}
        <button className="btn s" type="button" disabled={busy} onClick={save}>Zapisz</button>
      </div>

      {cancelOpen && (
        <div className="modal-backdrop-admin" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setCancelOpen(false); }}>
          <section className="card admin-modal" role="dialog" aria-modal="true" aria-labelledby={`cancel-${item.id}`}>
            <h2 id={`cancel-${item.id}`}>Odwołać trening?</h2>
            <p className="tv sm">Powód jest wymagany i zobaczą go gracze.</p>
            <textarea className="field" rows={3} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Np. awaria ogrzewania na sali" aria-label="Powód odwołania" />
            <span className="tv sm">{reason.trim().length}/200 (min. 3 znaki)</span>
            <div className="admin-actions">
              <button className="btn g" type="button" onClick={() => setCancelOpen(false)}>Wróć</button>
              <button className="btn s" type="button" disabled={busy || reason.trim().length < 3} onClick={confirmCancel}>Potwierdź odwołanie</button>
            </div>
          </section>
        </div>
      )}
    </article>
  );
}

export default function AdminPage() {
  const { session, profile } = useAuth();
  const router = useRouter();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const isAdmin = profile?.role === 'admin' && !profile?.blocked;

  useEffect(() => {
    if (session === null) router.replace('/login');
    else if (session && profile && !isAdmin) router.replace('/');
  }, [session, profile, isAdmin, router]);

  const load = useCallback(async () => {
    setError('');
    const { data, error: loadError } = await supabase
      .from('sessions')
      .select('id, starts_at, status, cost, location, note, cancel_reason')
      .gte('starts_at', new Date().toISOString())
      .order('starts_at', { ascending: true })
      .limit(20);
    if (loadError) setError(loadError.message);
    else setItems(data || []);
    setLoading(false);
  }, []);

  useEffect(() => { if (isAdmin) load(); }, [isAdmin, load]);

  if (!session || !isAdmin) return null;

  return (
    <section className="admin-page">
      <div>
        <h1>Zarządzaj treningami</h1>
        <p className="tv">Dodawaj terminy, ustalaj koszt i lokalizację, odwołuj treningi.</p>
      </div>
      <AddTrainings onAdded={load} />
      {error && <div className="msg" role="alert">Nie udało się pobrać treningów: {error}</div>}
      {loading ? <p className="tv">Ładowanie treningów…</p> : (
        <div className="admin-list">
          {items.map((item) => <TrainingEditor key={`${item.id}-${item.status}`} item={item} onChanged={load} />)}
          {!items.length && <p className="tv">Brak nadchodzących treningów. Dodaj je powyżej.</p>}
        </div>
      )}
    </section>
  );
}
