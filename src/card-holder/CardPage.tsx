import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, Ref } from 'react';
import { folders } from '../briefcase/pages';
import type { Section } from '../briefcase/pages';
import { Dock } from './Dock';
import type { DockHandle } from './Dock';
import { ITEMS, LOOKS } from './items';
import type { Item } from './items';
import { METALS } from './metal';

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
  const [at, setAt] = useState(0);
  const [open, setOpen] = useState(false);
  const { tab } = folders[section];
  const items = ITEMS[section];
  const { accent, sheen, dark, phrases } = LOOKS[section];
  const { colour, etch, finish } = METALS[section];

  useEffect(() => {
    if (ready) heading.current!.focus({ preventScroll: true });
  }, [ready]);

  return (
    <main
      ref={ref}
      className={`card-page is-${finish}${dark ? ' is-dark' : ''}${ready ? ' is-ready' : ''}`}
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
          {section === 'skills' ? (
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
        onTurn={setAt}
        onOpen={setOpen}
        onClose={onClose}
      />
    </main>
  );
}

function Entry({ item, phrases }: { item: Item; phrases: string[] }) {
  const { title, under, picture, points, facts, more, foot, links } = item;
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
      {more && (
        <>
          <h4>{more.title}</h4>
          <Points points={more.points} phrases={phrases} />
        </>
      )}
      {foot && <p className="card-page-note">{foot}</p>}
      {links?.map((link) => (
        <a key={link.href} href={link.href} target="_blank" rel="noreferrer">
          {link.label}
        </a>
      ))}
    </>
  );
}

function Points({ points, phrases }: { points: string[]; phrases: string[] }) {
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
