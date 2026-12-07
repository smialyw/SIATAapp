'use client';
import { useEffect, useRef, useState } from 'react';
import { clampOffset, drawAvatar } from '../lib/avatar';

const BOX = 256;

// Proste kadrowanie awatara: przeciągnij zdjęcie, zmień powiększenie suwakiem lub strzałkami.
export default function AvatarCropper({ bitmap, busy, closing = false, onCancel, onSave }) {
  const canvas = useRef(null);
  const drag = useRef(null);
  const [zoom, setZoom] = useState(1);
  const [off, setOff] = useState([0, 0]);

  useEffect(() => { drawAvatar(canvas.current, bitmap, zoom, off[0], off[1]); }, [bitmap, zoom, off]);

  const move = (dx, dy) => setOff((o) => clampOffset(bitmap, zoom, o[0] + dx, o[1] + dy));
  const changeZoom = (value) => {
    const z = Math.min(3, Math.max(1, value));
    setZoom(z);
    setOff((o) => clampOffset(bitmap, z, o[0], o[1]));
  };

  return (
    <div className={`crop-backdrop ${closing ? 'is-closing' : ''}`} role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onCancel(); }}>
      <section className="crop-modal" role="dialog" aria-modal="true" aria-labelledby="crop-title">
        <h2 id="crop-title">Kadruj zdjęcie</h2>
        <p className="crop-hint">Przeciągnij zdjęcie, aby ustawić kadr. Suwakiem zmienisz powiększenie.</p>
        <div
          className="crop-box"
          style={{ width: BOX, height: BOX }}
          tabIndex={0}
          role="application"
          aria-label="Podgląd kadru. Strzałki przesuwają zdjęcie, plus i minus zmieniają powiększenie."
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = [e.clientX, e.clientY]; }}
          onPointerMove={(e) => {
            if (!drag.current) return;
            move((e.clientX - drag.current[0]) / BOX, (e.clientY - drag.current[1]) / BOX);
            drag.current = [e.clientX, e.clientY];
          }}
          onPointerUp={() => { drag.current = null; }}
          onPointerCancel={() => { drag.current = null; }}
          onKeyDown={(e) => {
            const step = 0.03;
            if (e.key === 'ArrowLeft') { e.preventDefault(); move(-step, 0); }
            else if (e.key === 'ArrowRight') { e.preventDefault(); move(step, 0); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); move(0, -step); }
            else if (e.key === 'ArrowDown') { e.preventDefault(); move(0, step); }
            else if (e.key === '+' || e.key === '=') changeZoom(zoom + 0.1);
            else if (e.key === '-') changeZoom(zoom - 0.1);
          }}
        >
          <canvas ref={canvas} width={BOX} height={BOX} />
          <span className="crop-mask" aria-hidden="true" />
        </div>
        <label className="crop-zoom">
          <span>Powiększenie</span>
          <input type="range" min="1" max="3" step="0.01" value={zoom} onChange={(e) => changeZoom(Number(e.target.value))} aria-label="Powiększenie" />
        </label>
        <div className="crop-actions">
          <button type="button" className="crop-btn" onClick={onCancel} disabled={busy}>Anuluj</button>
          <button type="button" className="crop-btn is-primary" onClick={() => onSave(zoom, off)} disabled={busy}>{busy ? 'Zapisywanie…' : 'Zapisz'}</button>
        </div>
      </section>
    </div>
  );
}
