/** A list of points, with their key phrases in bold. */
export function Points({ points, phrases }: { points: string[]; phrases: string[] }) {
  return (
    <ul>
      {points.map((point) => (
        <li key={point}>{emphasise(point, phrases)}</li>
      ))}
    </ul>
  );
}

/** The text unchanged, with its key phrases in bold. */
function emphasise(text: string, phrases: string[]) {
  if (!phrases.length) return text;
  const any = phrases.map((phrase) => phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  // Splitting on a group keeps what it matched, as every second part
  return text.split(new RegExp(`(${any})`)).map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part));
}
