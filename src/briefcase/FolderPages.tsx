import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { motion } from 'framer-motion';
import { folderPagesVariants } from '../motion';
import { highlight } from './highlights';
import { folders } from './pages';
import type { Section } from './pages';
import { SkillsFan } from './SkillsFan';

interface FolderPagesProps {
  section: Section;
  onPutBack: () => void;
}

/** The open folder's two pages. Escape, or a click beside the folder, puts it back. */
export function FolderPages({ section, onPutBack }: FolderPagesProps) {
  const { tab, cover, back, tabAt } = folders[section];
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);

  return (
    <motion.div
      ref={ref}
      className={`folder folder-${section}`}
      role="region"
      aria-labelledby="folder-title"
      tabIndex={-1}
      variants={folderPagesVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      onClick={(e) => e.target === e.currentTarget && onPutBack()}
      onKeyDown={(e) => e.key === 'Escape' && onPutBack()}
    >
      <div
        className="folder-spread"
        style={{ '--cover': cover, '--back': back, '--tab': tabAt } as CSSProperties}
      >
        <div className="folder-tab">
          <h1 id="folder-title">{tab}</h1>
        </div>
        {section === 'skills' ? <SkillsFan /> : <IndexPages section={section} />}
      </div>
    </motion.div>
  );
}

/** An index on the left page, and what is chosen from it on the right. */
function IndexPages({ section }: { section: Section }) {
  const { groups } = folders[section];
  const [{ page, turned }, setChoice] = useState({ page: groups[0].pages[0], turned: false });
  const flat = groups.every((g) => !g.heading);

  return (
    <>
      <section className="folder-left" aria-label="Index">
        <div className={`folder-index${flat ? ' folder-flat' : ''}`}>
          {groups.map(({ heading, pages }) => (
            <div key={heading ?? 'all'} className={heading && 'folder-group'}>
              {heading && <h2>{heading}</h2>}
              {pages.map((p) => (
                <button
                  key={p.row}
                  type="button"
                  className="folder-pick"
                  aria-pressed={p === page}
                  onClick={() => p !== page && setChoice({ page: p, turned: true })}
                >
                  <span>
                    {p.row}
                    {p === page && <span className="folder-circle" aria-hidden="true" />}
                  </span>
                  {p.when && <span className="folder-when">{p.when}</span>}
                </button>
              ))}
            </div>
          ))}
        </div>
      </section>
      <section className="folder-right" aria-live="polite">
        {/* A new key replays the page turn and the highlighter */}
        <article key={page.row} className={`folder-sheet${turned ? ' folder-turned' : ''}`}>
          <h2>{page.title}</h2>
          {page.place && <p className="folder-place">{page.place}</p>}
          <Points points={page.points} />
          {page.more && (
            <>
              <h3>{page.more.title}</h3>
              <Points points={page.more.points} />
            </>
          )}
          {(page.foot || page.links) && (
            <div className="folder-foot">
              {page.foot && <p>{page.foot}</p>}
              {page.links?.map((link) => (
                <a key={link.href} href={link.href} target="_blank" rel="noreferrer">
                  {link.label}
                </a>
              ))}
            </div>
          )}
        </article>
      </section>
    </>
  );
}

function Points({ points }: { points: string[] }) {
  return (
    <ul>
      {points.map((point) => (
        <li key={point}>
          {highlight(point).map(({ text, pen }, i) =>
            pen ? (
              <mark key={i} className={`folder-ink folder-ink-${pen}`} style={{ '--i': i } as CSSProperties}>
                {text}
              </mark>
            ) : (
              text
            ),
          )}
        </li>
      ))}
    </ul>
  );
}
