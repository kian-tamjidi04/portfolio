import { useEffect, useRef } from 'react';
import { skills } from './pages';
import { STRIPS } from './swatches';

interface SkillsPanelProps {
  at: number;
  onChoose: (at: number) => void;
  onHover: (at: number | null) => void;
}

/**
 * What goes with the swatches, which are drawn in the 3D scene: the intro, a button for each swatch that shows
 * when the keyboard reaches it, and the top swatch's skills for screen readers.
 */
export function SkillsPanel({ at, onChoose, onHover }: SkillsPanelProps) {
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    panel.current!.focus({ preventScroll: true });
    return () => onHover(null);
  }, [onHover]);

  const { label, items } = STRIPS[at];
  return (
    <section ref={panel} tabIndex={-1} className="skills-panel" aria-label={skills.label}>
      <p className="skills-intro">{skills.intro}</p>
      {STRIPS.map((strip, i) => (
        <button
          key={strip.label}
          type="button"
          className="briefcase-key-button"
          aria-pressed={i === at}
          onClick={() => onChoose(i)}
          onFocus={(e) => e.currentTarget.matches(':focus-visible') && onHover(i)}
          onBlur={() => onHover(null)}
        >
          {strip.label}
        </button>
      ))}
      <div className="visually-hidden" aria-live="polite">
        <h2>{label}</h2>
        <ul>
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
