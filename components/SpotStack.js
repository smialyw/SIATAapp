'use client';
import { useEffect, useState } from 'react';

const nameOf = (signup) => signup.guest_name || signup.profile?.nick || (signup.user_id ? 'Użytkownik' : 'Gość');

// Stan zapisów: stos kółek, po jednym na każde miejsce listy głównej. Zajęte pokazują
// zdjęcie albo pierwszą literę, wolne mają przerywany obrys. Przy komplecie dochodzą
// małe pola rezerwy.
export default function SpotStack({ main, reserve, spots, reserveLimit, currentUserId, ended }) {
  // Kolejne kółka wjeżdżają po sobie tylko przy wejściu; nowy zapis pojawia się od razu.
  const [entered, setEntered] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setEntered(true), 1200);
    return () => clearTimeout(timer);
  }, []);

  const count = Math.max(spots, 1);
  return (
    <>
      <div className="spots" role="img" aria-label={`Lista główna: zajęte ${main.length} z ${spots} miejsc`}>
        <div className={`spots-row ${count > 7 ? 'is-crowded' : ''}`} style={{ '--c': count }}>
          {Array.from({ length: count }, (_, i) => {
            const signup = main[i];
            const mine = !!signup && signup.user_id === currentUserId;
            const photo = signup?.profile?.avatar_url;
            return (
              <span key={i} className={`spot ${signup ? '' : 'is-free'} ${mine ? 'is-mine' : ''}`}>
                <span key={signup?.id || 'free'} className="spot-face" style={{ '--d': entered ? '0ms' : `${i * 55}ms` }}>
                  {photo
                    ? <img src={photo} alt="" referrerPolicy="no-referrer" />
                    : signup ? (mine ? 'Ty' : nameOf(signup).trim().charAt(0).toUpperCase()) : null}
                </span>
              </span>
            );
          })}
        </div>
      </div>
      {main.length >= spots && (!ended || reserve.length > 0) && (
        <div className="spots-reserve" role="img" aria-label={`Rezerwa: zajęte ${reserve.length} z ${reserveLimit} miejsc`}>
          <span>rezerwa</span>
          {Array.from({ length: Math.max(reserveLimit, reserve.length) }, (_, i) => (
            <i key={i} className={`${reserve[i] ? 'is-taken' : ''} ${reserve[i] && reserve[i].user_id === currentUserId ? 'is-mine' : ''}`} />
          ))}
        </div>
      )}
    </>
  );
}
