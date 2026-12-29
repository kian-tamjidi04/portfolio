import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, Ref } from 'react';
import { folders } from '../briefcase/pages';
import type { Section } from '../briefcase/pages';
import { Deck } from './Deck';
import type { DeckHandle } from './deckMotion';
import { Dock } from './Dock';
import type { DockHandle } from './Dock';
import { ITEMS, LOOKS } from './items';
import type { Item, Part } from './items';
import { METALS } from './metal';
import { Points } from './Points';

interface CardPageProps {
  ref: Ref<HTMLElement>;
  section: Section;
  /** Whether the page has finished opening and can be used. */
  ready: boolean;
  onClose: () => void;
}

/** A section as a page, one item at a time, with a dock of the card's own metal to move between them. */
export function CardPage({ ref, section, ready, onClose }: CardPageProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const dock = useRef<DockHandle>(null);
  const deck = useRef<DeckHandle>(null);
  const [at, setAt] = useState(0);
  const [open, setOpen] = useState(false);
  const { tab } = folders[section];
  const items = ITEMS[section];
  const dealt = items.every(hasParts);
  const { accent, sheen, dark, phrases } = LOOKS[section];
  const { colour, etch, finish } = METALS[section];

  useEffect(() => {
    if (ready) heading.current!.focus({ preventScroll: true });
  }, [ready]);

  return (
    <main
      ref={ref}
      className={`card-page is-${finish}${dark ? ' is-dark' : ''}${dealt ? ' has-deck' : ''}${ready ? ' is-ready' : ''}`}
      style={{ '--accent': accent, '--metal': colour, '--on-metal': etch, '--sheen': sheen } as CSSProperties}
    >
      <header inert={open}>
        <h2 ref={heading} tabIndex={-1}>
          {tab}
        </h2>
        <button type="button" aria-label={`Close ${tab}`} onClick={onClose}>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M2.5 2.5l11 11M13.5 2.5l-11 11" />
          </svg>
        </button>
      </header>
      {/* Takes the focus so that the arrow keys scroll it, which not every browser allows by itself */}
      <div
        ref={scroller}
        className="card-page-scroller"
        role="region"
        aria-label={`${tab} details`}
        tabIndex={0}
        inert={open}
      >
        <div className="card-page-items">
          {dealt ? (
            <Deck
              ref={deck}
              label={tab}
              items={items}
              at={at}
              phrases={phrases}
              scroller={scroller}
              dock={dock}
              onTurn={setAt}
            />
          ) : section === 'skills' ? (
            <Skills groups={items} onPick={(i) => dock.current!.pick(i)} />
          ) : (
            items.map((item, i) => (
              <article key={item.title} data-item inert={i !== at} className={i === at ? 'is-current' : ''}>
                <Entry item={item} phrases={phrases} />
              </article>
            ))
          )}
        </div>
      </div>
      <Dock
        ref={dock}
        label={tab}
        items={items}
        at={at}
        open={open}
        scroller={scroller}
        deck={dealt ? deck : undefined}
        onTurn={setAt}
        onOpen={setOpen}
        onClose={onClose}
      />
    </main>
  );
}

const hasParts = (item: Item): item is Item & { parts: Part[] } => !!item.parts;

function Entry({ item, phrases }: { item: Item; phrases: string[] }) {
  const { title, under, picture, points, facts } = item;
  const details = facts && (
    <dl>
      {facts.map(({ label, value }) => (
        <div key={label}>
          <dt className="card-page-note">{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
  return (
    <>
      <div>
        <h3>{title}</h3>
        {under && <p className="card-page-note">{under}</p>}
      </div>
      {picture && (
        <div className="card-page-portrait">
          <img src={picture.src} alt={picture.alt} />
          {details}
        </div>
      )}
      {points.length > 0 && <Points points={points} phrases={phrases} />}
      {!picture && details}
    </>
  );
}

/** Every skill at once, running on from group to group. The dock brings one group into focus. */
function Skills({ groups, onPick }: { groups: Item[]; onPick: (group: number) => void }) {
  return (
    <div className="card-page-skills">
      {groups.map(({ name, points }, i) => (
        <ul key={name} data-group aria-label={name}>
          {points.map((skill) => (
            <li key={skill} onClick={() => onPick(i)}>
              {skill}
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}
