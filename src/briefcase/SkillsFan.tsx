import { useState } from 'react';
import type { CSSProperties } from 'react';
import { skills } from './pages';

/** The strips in fan order: the category in content.ts, a name short enough for a strip, and colours. */
const STRIPS = [
  { label: 'Languages and Frameworks', short: 'Languages', color: '#d9a53a', ink: 'var(--ink)' },
  { label: 'Design', short: 'Design', color: '#6fa368', ink: 'var(--ink)' },
  { label: 'AI Tools', short: 'AI Tools', color: '#dd6f2c', ink: 'var(--ink)' },
  { label: 'Dev Tools', short: 'Dev Tools', color: '#8fb3c4', ink: 'var(--ink)' },
  { label: 'Soft Skills', short: 'Soft Skills', color: '#b5402f', ink: '#fff' },
].map((strip) => ({ ...strip, items: skills.categories.find((c) => c.label === strip.label)!.items }));

/** Each skill gets its own shade of the strip's colour, from deep to pale. */
function shade(hex: string, i: number, count: number) {
  const k = -0.24 + (0.86 * i) / (count - 1);
  const channels = [1, 3, 5].map((at) => {
    const v = parseInt(hex.slice(at, at + 2), 16);
    return Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k);
  });
  return `rgb(${channels.join(', ')})`;
}

/** The same shades running down a strip, under its name. */
function stripes(color: string, count: number) {
  const top = 27;
  const height = (100 - top) / count;
  const bands = Array.from({ length: count }, (_, i) => {
    const from = top + i * height;
    return `var(--paper) ${from}% ${from + 0.6}%, ${shade(color, i, count)} ${from + 0.6}% ${from + height}%`;
  });
  return `linear-gradient(${color} 0 ${top}%, ${bands.join(', ')})`;
}

export function SkillsFan() {
  const [{ at, turned }, setChoice] = useState({ at: 0, turned: false });
  const now = STRIPS[at];

  return (
    <>
      <section className="folder-left" aria-label="Index">
        <div className="folder-fan">
          <div>
            {STRIPS.map((strip, i) => (
              <button
                key={strip.label}
                type="button"
                className="folder-strip"
                aria-pressed={i === at}
                onClick={() => i !== at && setChoice({ at: i, turned: true })}
                style={{
                  zIndex: 10 - Math.abs(i - at),
                  background: stripes(strip.color, strip.items.length),
                  color: strip.ink,
                  transform: `rotate(${(i - 2) * 14}deg) translateY(${i === at ? -22 : 0}px)`,
                }}
              >
                {strip.short}
              </button>
            ))}
            <span className="folder-rivet" aria-hidden="true" />
          </div>
        </div>
      </section>
      <section className="folder-right" aria-live="polite">
        <article key={now.label} className={`folder-sheet${turned ? ' folder-turned' : ''}`}>
          <h2>{now.label}</h2>
          <p className="folder-place">{skills.intro}</p>
          <ul
            className="folder-chips"
            style={{ gridTemplateColumns: `repeat(${now.items.length > 6 ? 4 : 3}, minmax(0, 1fr))` }}
          >
            {now.items.map((item, i) => (
              <li key={item} style={{ '--i': i } as CSSProperties}>
                <span aria-hidden="true" style={{ background: shade(now.color, i, now.items.length) }} />
                <p>{item}</p>
              </li>
            ))}
          </ul>
        </article>
      </section>
    </>
  );
}
