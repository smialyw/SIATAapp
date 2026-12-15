'use client';
import { useEffect } from 'react';

// Tło aplikacji w czystym CSS (zamiast WebGL GrainGradient). Trzy miękkie, wydłużone smugi światła
// w kolorach z siata_design_system.md powoli dryfują po ukosie. Ruch to wyłącznie `transform`
// (składanie warstw na karcie graficznej), bez płótna, bez shaderów i bez pętli w JS.
// Kolory i ruch są w app/globals.css (sekcja „Tło”), motyw zmienia je samym CSS przez [data-theme].
// Ziarno to osobna warstwa #grain (statyczny PNG) w Shell.js.
//
// JS robi tylko jedno: zatrzymuje animację, gdy karta jest ukryta albo włączono oszczędzanie danych.
// prefers-reduced-motion obsługuje CSS (smugi stoją w miejscu).
export default function Background() {
  useEffect(() => {
    const el = document.getElementById('bg');
    if (!el) return undefined;
    const saveData = !!navigator.connection?.saveData;
    const sync = () => { el.dataset.paused = saveData || document.hidden ? '1' : ''; };
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, []);

  return (
    <div id="bg" aria-hidden="true">
      <i className="bg-s bg-s1" />
      <i className="bg-s bg-s2" />
      <i className="bg-s bg-s3" />
    </div>
  );
}
