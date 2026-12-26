import { useEffect, useRef } from 'react';
import type { CSSProperties, Ref } from 'react';
import { folders, skills } from '../briefcase/pages';
import type { Page, Section } from '../briefcase/pages';
import data from './card-animations.json';

/** How far past the end a page is pulled, in pixels, for it to go back to the holder once let go. */
const COMMIT = 90;
/** A pause in scrolling, in milliseconds, that makes the next scroll a new one. */
const PAUSE = 220;
/** How long a wheel can rest between steps, in milliseconds, before that counts as letting go. */
const REST = 400;

interface CardPageProps {
  ref: Ref<HTMLElement>;
  section: Section;
  /** Whether the page has finished opening and can be used. */
  ready: boolean;
  onPull: (share: number) => void;
  onRelease: () => void;
  onClose: () => void;
}

/** A section as an ordinary page. Pulling on past the end, or down from the top, and letting go puts it back. */
export function CardPage({ ref, section, ready, onPull, onRelease, onClose }: CardPageProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const { tab, groups } = folders[section];

  useEffect(() => {
    if (ready) heading.current!.focus({ preventScroll: true });
  }, [ready]);

  useEffect(() => {
    if (!ready) return;
    const el = scroller.current!;
    const atEnd = () => el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
    const atTop = () => el.scrollTop <= 0;
    let gone = false;
    const pull = (pixels: number) => {
      if (gone) return;
      const share = Math.max(0, pixels) / COMMIT;
      // It follows as far as it has to go, and then ever less, while it is held
      onPull(share < 1 ? share : 2 - Math.exp(1 - share));
    };
    const letGo = (pixels: number) => {
      if (gone) return;
      gone = pixels >= COMMIT;
      if (gone) onClose();
      else onRelease();
    };

    // Only a touch that starts at the end can pull, so a scroll's own momentum never closes the page
    let touch: { x: number; y: number; end: boolean; top: boolean; way: number | null; pulled: number } | null = null;
    const onStart = (e: TouchEvent) => {
      if (touch?.way) letGo(0); // a second finger calls it off
      const { clientX: x, clientY: y } = e.touches[0];
      const alone = e.touches.length === 1 && getSelection()?.isCollapsed !== false;
      touch = alone ? { x, y, end: atEnd(), top: atTop(), way: null, pulled: 0 } : null;
    };
    const onMove = (e: TouchEvent) => {
      if (!touch) return;
      const up = touch.y - e.touches[0].clientY;
      const across = Math.abs(touch.x - e.touches[0].clientX);
      if (touch.way === null) {
        if (Math.max(Math.abs(up), across) < 4) return;
        const pulls = Math.abs(up) > across && (up > 0 ? touch.end : touch.top);
        touch.way = pulls ? Math.sign(up) : 0;
      }
      if (!touch.way) return;
      if (e.cancelable) e.preventDefault();
      touch.pulled = up * touch.way;
      pull(touch.pulled);
    };
    const onEnd = () => {
      if (touch?.way) letGo(touch.pulled);
      touch = null;
    };
    const onCancel = () => {
      if (touch?.way) letGo(0);
      touch = null;
    };

    // The same for a wheel or trackpad, which has to pause at the end first. Neither says when it is let
    // go, so that is when it comes to rest. Scrolling back before then keeps the page open.
    let last = 0;
    let armed = false;
    let wheeled = 0;
    let timer = 0;
    const onWheel = (e: WheelEvent) => {
      const down = atEnd() && e.deltaY > 0;
      if (e.timeStamp - last > PAUSE) armed = down;
      last = e.timeStamp;
      if (e.ctrlKey || !(wheeled > 0 || (armed && down))) return;
      e.preventDefault();
      wheeled = Math.min(Math.max(0, wheeled + e.deltaY * 0.5), 2 * COMMIT);
      pull(wheeled);
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        letGo(wheeled);
        wheeled = 0;
      }, REST);
    };

    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: false });
    el.addEventListener('touchend', onEnd);
    el.addEventListener('touchcancel', onCancel);
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      clearTimeout(timer);
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('touchcancel', onCancel);
      el.removeEventListener('wheel', onWheel);
    };
  }, [ready, onPull, onRelease, onClose]);

  return (
    <main ref={ref} className="card-page" style={{ '--card': data.colours[section] } as CSSProperties}>
      <div ref={scroller} className="card-page-scroller">
        <header>
          <h2 ref={heading} tabIndex={-1}>
            {tab}
          </h2>
          <button type="button" aria-label={`Close ${tab}`} onClick={onClose}>
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M3 3l10 10M13 3L3 13" />
            </svg>
          </button>
        </header>
        {section === 'skills' && <Skills />}
        {groups.map((group, i) => (
          <section key={group.heading ?? i}>
            {group.heading && <h3>{group.heading}</h3>}
            {group.pages.map((page) => (
              <Entry key={page.row} page={page} under={group.heading} />
            ))}
          </section>
        ))}
        <footer>
          <button type="button" onClick={onClose}>
            Put {tab} back
          </button>
          <p>or keep scrolling</p>
        </footer>
      </div>
    </main>
  );
}

function Entry({ page, under }: { page: Page; under?: string }) {
  const Title = under ? 'h4' : 'h3';
  return (
    <article>
      <Title>{page.title}</Title>
      {page.when && <p className="card-page-note">{page.when}</p>}
      {page.place && page.place !== under && <p className="card-page-note">{page.place}</p>}
      <Points points={page.points} />
      {page.more && (
        <>
          <h4>{page.more.title}</h4>
          <Points points={page.more.points} />
        </>
      )}
      {page.foot && <p className="card-page-note">{page.foot}</p>}
      {page.links?.map((link) => (
        <a key={link.href} href={link.href} target="_blank" rel="noreferrer">
          {link.label}
        </a>
      ))}
    </article>
  );
}

function Skills() {
  return (
    <section>
      <p>{skills.intro}</p>
      {skills.categories.map((category) => (
        <article key={category.label}>
          <h3>{category.label}</h3>
          <Points points={category.items} />
        </article>
      ))}
    </section>
  );
}

function Points({ points }: { points: string[] }) {
  return (
    <ul>
      {points.map((point) => (
        <li key={point}>{point}</li>
      ))}
    </ul>
  );
}
