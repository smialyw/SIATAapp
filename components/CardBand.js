// Pas na całą szerokość u góry karty: powiadomienie (tone="note", szałwia) albo odwołanie (tone="off", cegła).
// Karta musi ustawić --pad na swój wewnętrzny margines, żeby pas dochodził do krawędzi (globals.css, .card-band).
export default function CardBand({ tone = 'note', icon, label, action, children }) {
  return (
    <div className={`card-band is-${tone}`} role="note" aria-label={label}>
      {icon}
      <p>{children}</p>
      {action}
    </div>
  );
}
