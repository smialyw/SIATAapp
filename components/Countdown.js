'use client';
import { useEffect, useRef, useState } from 'react';
import { countdown } from '../lib/schedule';

// Tekst odliczania do podanej chwili, odświeżany co sekundę. Po dojściu do zera
// woła onDone (np. ponowne pobranie treningów, gdy ruszają zapisy).
export default function Countdown({ to, onDone }) {
  const target = new Date(to).getTime();
  const [now, setNow] = useState(() => Date.now());
  const done = useRef(false);

  useEffect(() => {
    done.current = false;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [target]);

  useEffect(() => {
    if (now >= target && !done.current) { done.current = true; onDone?.(); }
  }, [now, target, onDone]);

  return <span className="num">{countdown(target - now)}</span>;
}
