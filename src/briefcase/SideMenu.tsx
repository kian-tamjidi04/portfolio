import { useEffect, useRef } from 'react';
import type { CSSProperties } from 'react';
import { folders } from './pages';
import type { Slot } from './rig';

interface SideMenuProps {
  slots: Slot[];
  shown: boolean;
  /** Whether it makes way for the toy car, and can't be used. */
  locked: boolean;
  /** Whether it hangs along the top, clear of what is out, instead of down the right. */
  across: boolean;
  /** What is out, or on its way out. */
  current: Slot | null;
  /** Whether it is coming in as the case opens, which it waits for. */
  opening: boolean;
  /** The one to focus, once it has been put back. */
  focus: Slot | null;
  onHover: (slot: Slot | null) => void;
  onVisit: (slot: Slot) => void;
}

/** The card's gold stands out from the rest, as it is how to get in touch. */
const coverOf = (slot: Slot) =>
  slot === 'card' ? 'var(--gold)' : slot === 'about' ? 'var(--leather)' : folders[slot].cover;

/** Shortcuts down the right of the screen, or along the top while something is out, shaped like folder tabs, in the colours of what they bring out. */
export function SideMenu({ slots, shown, locked, across, current, opening, focus, onHover, onVisit }: SideMenuProps) {
  const menu = useRef<HTMLElement>(null);
  useEffect(() => {
    if (shown && focus) menu.current!.querySelector<HTMLElement>(`[data-slot=${focus}]`)!.focus();
  }, [shown, focus]);

  return (
    <nav
      ref={menu}
      className={`side-menu${shown ? '' : ' is-hidden'}${across ? ' is-across' : focus ? ' is-back' : ''}${opening ? ' is-opening' : ''}${locked ? ' is-locked' : ''}`}
      aria-label="Folders"
      inert={!shown || locked}
    >
      {slots.map((slot) => (
        <button
          key={slot}
          type="button"
          data-slot={slot}
          aria-current={slot === current || undefined}
          style={{ '--cover': coverOf(slot) } as CSSProperties}
          onClick={() => onVisit(slot)}
          onPointerEnter={() => onHover(slot)}
          onPointerLeave={() => onHover(null)}
          onFocus={(e) => e.currentTarget.matches(':focus-visible') && onHover(slot)}
          onBlur={() => onHover(null)}
        >
          <span>{slot === 'card' ? 'Contact Me' : folders[slot].tab}</span>
        </button>
      ))}
    </nav>
  );
}
