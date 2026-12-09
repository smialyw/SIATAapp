'use client';
import { useRef } from 'react';
import { useIndicator } from '../lib/useIndicator';

// Zakładki sekcji panelu: linia sprężyście przeskakuje na wybraną zakładkę
// (pozycję mierzy useIndicator), a pod kursorem płynie delikatne tło.
export function AdminTabs({ tabs, icons, value, onChange }) {
  const ref = useIndicator(value);
  const spot = useRef(null);

  function hover(event) {
    const box = ref.current;
    if (event.pointerType !== 'mouse' || !box) return;
    const button = event.currentTarget;
    // Przy wejściu kursora tło pojawia się w miejscu, zamiast dojeżdżać z poprzedniego.
    const entering = !box.classList.contains('is-hot');
    if (entering) spot.current.style.transitionProperty = 'opacity';
    box.style.setProperty('--hot-x', `${button.offsetLeft}px`);
    box.style.setProperty('--hot-w', `${button.offsetWidth}px`);
    if (entering) {
      void spot.current.offsetWidth;
      spot.current.style.transitionProperty = '';
    }
    box.classList.add('is-hot');
  }

  return (
    <div ref={ref} className="adm-tabs" role="tablist" aria-label="Sekcje panelu admina" onPointerLeave={() => ref.current?.classList.remove('is-hot')}>
      <span ref={spot} className="adm-tabs-spot" aria-hidden="true" />
      <span className="adm-tabs-line" aria-hidden="true" />
      {tabs.map(([key, text]) => (
        <button key={key} type="button" role="tab" aria-selected={value === key} className={value === key ? 'active' : ''} onClick={() => onChange(key)} onPointerEnter={hover}>
          {icons[key]}<span>{text}</span>
        </button>
      ))}
    </div>
  );
}

// Przełącznik dnia na telefonie. Płytka to przycięta kopia podpisów: przednia
// krawędź wyrywa w stronę wybranego dnia, tylna dogania (sam CSS, atrybut data-day).
export function DaySwitch({ days, value, onChange }) {
  const content = (d) => <>{d.label}<small>{d.detail}</small></>;
  return (
    <div className="adm-dayswitch">
      <div className="adm-days" data-day={value} role="tablist" aria-label="Wybierz trening do edycji">
        {days.map((d, i) => (
          <button key={d.label} type="button" role="tab" aria-selected={value === i} onClick={() => onChange(i)}>{content(d)}</button>
        ))}
        <span className="adm-days-plate" aria-hidden="true">
          <span className="adm-days-cut">
            {days.map((d) => <span key={d.label}>{content(d)}</span>)}
          </span>
        </span>
      </div>
    </div>
  );
}
