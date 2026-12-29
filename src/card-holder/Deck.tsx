import { useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, Ref, RefObject } from 'react';
import { moveDeck } from './deckMotion';
import type { DeckHandle } from './deckMotion';
import type { DockHandle } from './Dock';
import type { Item, Part } from './items';
import { Points } from './Points';

interface DeckProps {
  ref: Ref<DeckHandle>;
  label: string;
  items: (Item & { parts: Part[] })[];
  at: number;
  phrases: string[];
  scroller: RefObject<HTMLElement | null>;
  dock: RefObject<DockHandle | null>;
  onTurn: (to: number) => void;
}

/** Items as metal cards, each drawn up over the last, with a switch between the parts of the one on top. */
export function Deck({ ref, label, items, at, phrases, scroller, dock, onTurn }: DeckProps) {
  const root = useRef<HTMLDivElement>(null);
  const motion = useRef<ReturnType<typeof moveDeck>>(null);
  const [part, setPart] = useState(0);
  // Every item has the same number of parts, but not always the same names for them
  const { parts } = items[0];
  const switched = parts.length > 1;

  useLayoutEffect(() => {
    const deck = moveDeck(
      root.current!,
      () => scroller.current!,
      () => dock.current,
      (item, next) => {
        onTurn(item);
        setPart(next);
      },
    );
    motion.current = deck;
    return deck.stop;
  }, [scroller, dock, onTurn]);

  useImperativeHandle(
    ref,
    () => ({
      go: (...to) => motion.current!.go(...to),
      drag: (x) => motion.current!.drag(x),
      drop: (...end) => motion.current!.drop(...end),
      settle: () => motion.current!.settle(),
      moving: () => motion.current!.moving(),
    }),
    [],
  );

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const to = part + step;
    if (motion.current!.go(at, to)) {
      e.currentTarget.querySelectorAll<HTMLElement>('[role=tab]')[to].focus({ preventScroll: true });
    }
  };

  /** A part's name, or all of its names on top of one another where they change with the item. */
  const nameOf = (i: number) => {
    const names = items.map((item) => item.parts[i].name);
    if (names.every((name) => name === names[0])) return names[0];
    return (
      <span className="deck-names">
        {names.map((name, j) => (
          <span key={j}>{name}</span>
        ))}
      </span>
    );
  };

  return (
    <div ref={root} className="deck">
      <div className={`deck-cards${switched ? '' : ' is-bare'}`}>
        {items.map(({ name, detail, title }) => (
          <div key={title} className="deck-card">
            <div className="deck-letters">
              <p>
                <span>{name}</span>
                {detail && <span>{detail}</span>}
              </p>
              <h3>{title}</h3>
            </div>
          </div>
        ))}
      </div>
      {switched && (
        <div
          className="deck-switch"
          role="tablist"
          aria-label={`${label} details`}
          style={{ '--parts': parts.length } as CSSProperties}
          onKeyDown={onKeyDown}
        >
          <span className="deck-thumb" aria-hidden="true" />
          {parts.map((_, i) => (
            <button
              key={i}
              type="button"
              role="tab"
              id={`deck-tab-${i}`}
              aria-label={items[at].parts[i].name}
              aria-selected={i === part}
              aria-controls={`deck-panel-${at}-${i}`}
              tabIndex={i === part ? 0 : -1}
              onClick={() => motion.current!.go(at, i)}
            >
              {nameOf(i)}
            </button>
          ))}
          {/* The names again in the metal's own lettering, which show only where the thumb is */}
          <div className="deck-on-metal" aria-hidden="true">
            {parts.map((_, i) => (
              <span key={i}>{nameOf(i)}</span>
            ))}
          </div>
        </div>
      )}
      <div className="deck-stage">
        {items.map((item, i) =>
          item.parts.map(({ name, note, points, brief, links }, j) => (
            <div
              key={`${i} ${j}`}
              className={`deck-panel${brief ? ' is-brief' : ''}`}
              data-panel={i}
              id={`deck-panel-${i}-${j}`}
              {...(switched && { role: 'tabpanel', 'aria-label': name })}
            >
              {note && <p className="card-page-note">{note}</p>}
              <Points points={points} phrases={phrases} />
              {links?.map((link) => (
                <a
                  key={link.href}
                  className={switched ? 'deck-link' : 'deck-button'}
                  href={link.href}
                  target="_blank"
                  rel="noreferrer"
                >
                  {link.label}
                  {!switched && (
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                      <path d="M4 12L12 4M5.5 4H12v6.5" />
                    </svg>
                  )}
                </a>
              ))}
            </div>
          )),
        )}
      </div>
    </div>
  );
}
