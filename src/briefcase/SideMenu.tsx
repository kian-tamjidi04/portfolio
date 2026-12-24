import type { CSSProperties } from 'react';
import { folders } from './pages';
import type { Slot } from './rig';

interface SideMenuProps {
  slots: Slot[];
  /** The one to focus when the menu appears. */
  focus: Slot | null;
  busy: boolean;
  onHover: (slot: Slot | null) => void;
  onVisit: (slot: Slot) => void;
}

/** Shortcuts down the right of the screen, shaped like the folders' own tabs. */
export function SideMenu({ slots, focus, busy, onHover, onVisit }: SideMenuProps) {
  return (
    <nav className="side-menu" aria-label="Folders">
      {slots.map((slot) => (
        <button
          key={slot}
          type="button"
          autoFocus={slot === focus}
          aria-disabled={busy}
          style={{ '--cover': slot === 'card' ? 'var(--leather)' : folders[slot].cover } as CSSProperties}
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
