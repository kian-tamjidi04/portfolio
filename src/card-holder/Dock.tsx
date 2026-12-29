import { useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import type { MouseEvent, PointerEvent, Ref, RefObject } from 'react';
import type { Item } from './items';

/** Pixels a finger moves before it is a slide and not a tap. */
const SLOP = 7;
/** Pixels sideways that change the item, and up or down that open or close the menu. */
const CHANGE = 60;
const OPEN = 50;
/** Pixels over which one dot gives way to the next, and one name or group of skills to another. */
const HANDOVER = 170;
/** How far the page moves for each pixel of the finger. */
const PAGE = 1.6;
/** How much still gives past the first and last names, and past the top of the menu. */
const RESIST = { names: 0.25, menu: 0.15 };
/** Milliseconds to change item or spring back, which is --turn in the stylesheet, and for the menu. */
const TIME = { turn: 600, menu: 320 };
/** For the menu. */
const EASE = 'cubic-bezier(.2, .8, .2, 1)';
/** To change item. A tap goes slow, fast, slow, and a swipe carries on from a finger that has it moving. */
const TURN = { tap: 'cubic-bezier(.6, 0, .2, 1)', swipe: 'cubic-bezier(.25, .5, .2, 1)' };

export interface DockHandle {
  /** Goes to an item, closing the menu if it is open. */
  pick: (to: number) => void;
}

interface DockProps {
  ref: Ref<DockHandle>;
  label: string;
  items: Item[];
  at: number;
  open: boolean;
  /** Holds the pages, or the groups of skills, that move with the dock. */
  scroller: RefObject<HTMLElement | null>;
  onTurn: (to: number) => void;
  onOpen: (open: boolean) => void;
  onClose: () => void;
}

interface Finger {
  id: number;
  x: number;
  y: number;
  /** The menu's height when it was touched. */
  height: number;
  way: 'across' | 'up' | null;
}

const clamp = (value: number, most: number) => Math.max(-most, Math.min(most, value));
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const pagesIn = (scroller: HTMLElement) => [...scroller.querySelectorAll<HTMLElement>('[data-item]')];

/** Leaves the pages to the stylesheet, which shows only the current one. */
function rest(scroller: HTMLElement) {
  for (const { style } of pagesIn(scroller)) {
    style.display = style.top = style.transition = style.transform = style.opacity = '';
    style.removeProperty('--near');
  }
}

/** Moves a page sideways, with its neighbour alongside. Each fades by how far it is from the middle. */
function follow(scroller: HTMLElement, at: number, to: number, x: number, time = 0) {
  const width = scroller.offsetWidth;
  pagesIn(scroller).forEach(({ style }, i) => {
    if (i !== at && i !== to) {
      style.display = '';
      return;
    }
    const from = x + Math.sign(i - at) * width;
    style.transition = time ? `transform ${time}ms var(--turn-ease), --near ${time}ms var(--turn-ease)` : 'none';
    style.transform = `translateX(${from}px)`;
    style.setProperty('--near', String(1 - Math.min(1, Math.abs(from) / width)));
    style.opacity = 'var(--handover)';
    if (i === at || style.display) return;
    style.display = 'flex';
    // Its top, however far down the current page is
    style.top = `${scroller.scrollTop}px`;
  });
}

/** Moves the row of names. The stylesheet has the width of a name. */
function line(strip: HTMLElement, at: number, x = 0, time = 0) {
  strip.style.transition = time ? `transform ${time}ms var(--turn-ease)` : 'none';
  strip.style.transform = `translateX(calc(${-at} * var(--name) + ${x}px))`;
}

/** Sets how near each item is to being the current one, from 0 to 1, for the stylesheet to draw. */
function near(elements: Iterable<Element>, at: number, to = at, share = 0) {
  [...elements].forEach((element, i) => {
    const value = i === at ? 1 - share : i === to ? share : 0;
    (element as HTMLElement).style.setProperty('--near', String(value));
  });
}

/** Draws the dots, and has each arrow fade as the end that it leads to comes near. */
function mark(dots: HTMLElement, at: number, to = at, share = 0) {
  near(dots.children, at, to, share);
  const [first, last] = [dots.firstElementChild, dots.lastElementChild] as HTMLElement[];
  const { style } = dots.parentElement!;
  style.setProperty('--at-first', first.style.getPropertyValue('--near'));
  style.setProperty('--at-last', last.style.getPropertyValue('--near'));
}

/** Puts everything in its place for an item, which starts at its top. */
function arrive(scroller: HTMLElement, strip: HTMLElement, dots: HTMLElement, at: number) {
  rest(scroller);
  scroller.scrollTop = 0;
  strip.style.transform = `translateX(calc(${-at} * var(--name) + 0px))`;
  mark(dots, at);
  near(strip.children, at);
  near(scroller.querySelectorAll('[data-group]'), at);
}

/** The sheet of metal at the bottom of a page: slide it across to change item, and up for the menu, which its grip puts away. */
export function Dock({ ref, label, items, at, open, scroller, onTurn, onOpen, onClose }: DockProps) {
  const nav = useRef<HTMLElement>(null);
  const dim = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const grip = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLButtonElement>(null);
  const strip = useRef<HTMLSpanElement>(null);
  const dots = useRef<HTMLDivElement>(null);

  const finger = useRef<Finger | null>(null);
  const dragged = useRef(false);
  const timer = useRef(0);
  /** Finishes a change of item that is still moving. */
  const land = useRef<(() => void) | null>(null);

  /** Draws the dots, the arrows, the names and the skills part of the way between two items, or at rest. */
  const draw = (to = at, share = 0, sliding = false) => {
    nav.current!.parentElement!.toggleAttribute('data-sliding', sliding);
    mark(dots.current!, at, to, share);
    near(strip.current!.children, at, to, share);
    near(scroller.current!.querySelectorAll('[data-group]'), at, to, share);
  };

  /** Whatever moves next sets off as if from a finger, or from a tap. */
  const pace = (swiped: boolean) =>
    nav.current!.parentElement!.style.setProperty('--turn-ease', swiped ? TURN.swipe : TURN.tap);

  // Once an item has arrived, as a layout effect so that it never shows out of place
  useLayoutEffect(() => {
    arrive(scroller.current!, strip.current!, dots.current!, at);
  }, [at, scroller]);

  useEffect(() => () => clearTimeout(timer.current), []);

  /** Sets the menu's height, and dims the page in step. */
  const lift = (height: number, soft = false) => {
    const time = soft && !calm() ? TIME.menu : 0;
    const [m, d, g] = [menu.current!.style, dim.current!.style, grip.current!.style];
    const share = Math.min(1, height / sheet.current!.offsetHeight);
    m.transition = `height ${time}ms ${EASE}, visibility 0s ${height > 0 ? 0 : time}ms`;
    m.height = `${height}px`;
    // Not 'visible', which would show the menu through a page that is hidden behind its card
    m.visibility = height > 0 ? 'inherit' : 'hidden';
    d.transition = `opacity ${time}ms ${EASE}`;
    d.opacity = String(share);
    d.pointerEvents = height > 10 ? 'auto' : 'none';
    g.transition = `transform ${time}ms ${EASE}`;
    g.setProperty('--up', String(share));
  };

  const show = (up: boolean) => {
    // What is about to be hidden can't keep the focus
    if (!up && menu.current!.contains(document.activeElement)) title.current!.focus({ preventScroll: true });
    lift(up ? sheet.current!.offsetHeight : 0, true);
    onOpen(up);
  };

  const turn = (to: number, swiped = false) => {
    pace(swiped);
    const pages = pagesIn(scroller.current!);
    clearTimeout(timer.current);
    line(strip.current!, to, 0, TIME.turn);
    if (!pages.length || calm()) {
      draw(to, 1);
      onTurn(to);
      return;
    }
    // Somewhere to slide in from, if a finger hasn't already brought it
    if (!pages[to].style.display) follow(scroller.current!, at, to, 0);
    void pages[to].offsetWidth;
    follow(scroller.current!, at, to, Math.sign(at - to) * scroller.current!.offsetWidth, TIME.turn);
    draw(to, 1);
    land.current = () => {
      clearTimeout(timer.current);
      land.current = null;
      onTurn(to);
    };
    timer.current = window.setTimeout(land.current, TIME.turn);
  };

  const pick = (to: number) => {
    if (land.current || to < 0 || to >= items.length) return;
    if (open) show(false);
    if (to !== at) turn(to);
  };
  useImperativeHandle(ref, () => ({ pick }));

  // Before the page's own Escape, which closes the card
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      show(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  // The menu's height changes with the screen's, and a list too long for it scrolls
  useEffect(() => {
    const watch = new ResizeObserver(() => {
      const { style, scrollHeight, clientHeight } = list.current!;
      style.touchAction = scrollHeight > clientHeight + 1 ? 'pan-y' : 'none';
      if (open && !finger.current) menu.current!.style.height = `${sheet.current!.offsetHeight}px`;
    });
    watch.observe(sheet.current!);
    return () => watch.disconnect();
  }, [open]);

  const onDown = (e: PointerEvent) => {
    if (e.button || finger.current) return;
    dragged.current = false;
    land.current?.();
    // With the menu up, only the strip above the list drags it. This goes by where the finger
    // is, as a browser can take a touch just above a button to be on it.
    if (open && e.clientY > list.current!.getBoundingClientRect().top) return;
    const height = parseFloat(menu.current!.style.height) || 0;
    finger.current = { id: e.pointerId, x: e.clientX, y: e.clientY, height, way: null };
  };

  const onMove = (e: PointerEvent) => {
    const from = finger.current;
    if (from?.id !== e.pointerId) return;
    const [x, y] = [e.clientX - from.x, e.clientY - from.y];
    if (!from.way) {
      if (Math.hypot(x, y) < SLOP) return;
      from.way = Math.abs(x) > Math.abs(y) && from.height < 10 ? 'across' : 'up';
      nav.current!.setPointerCapture(e.pointerId);
    }
    if (from.way === 'up') {
      const [height, full] = [from.height - y, sheet.current!.offsetHeight];
      lift(height > full ? full + (height - full) * RESIST.menu : Math.max(0, height));
      return;
    }
    clearTimeout(timer.current); // it may still be springing back
    const width = scroller.current!.offsetWidth;
    const to = at + (x < 0 ? 1 : -1);
    if (items[to]) {
      line(strip.current!, at, clamp(x, width));
      follow(scroller.current!, at, to, clamp(x * PAGE, width));
      draw(to, Math.min(1, Math.abs(x) / HANDOVER), true);
    } else {
      line(strip.current!, at, x * RESIST.names);
      follow(scroller.current!, at, at, 0);
      draw(at, 0, true);
    }
  };

  const onEnd = (e: PointerEvent) => {
    const from = finger.current;
    if (from?.id !== e.pointerId) return;
    finger.current = null;
    if (!from.way) return;
    // The browser may follow this with a click on whatever is under the finger
    dragged.current = true;
    setTimeout(() => (dragged.current = false), 50);

    const [x, y] = [e.clientX - from.x, e.clientY - from.y];
    const cancelled = e.type === 'pointercancel';
    if (from.way === 'up') {
      const wasOpen = from.height > 10;
      const moved = !cancelled && (wasOpen ? y > OPEN : y < -OPEN);
      show(wasOpen !== moved);
      return;
    }
    const to = at + (x < 0 ? 1 : -1);
    if (!cancelled && Math.abs(x) > CHANGE && items[to]) {
      turn(to, true);
      return;
    }
    pace(true);
    line(strip.current!, at, 0, TIME.turn);
    draw();
    const beside = pagesIn(scroller.current!).findIndex((page, i) => i !== at && page.style.display);
    follow(scroller.current!, at, beside < 0 ? at : beside, 0, TIME.turn);
    timer.current = window.setTimeout(() => rest(scroller.current!), TIME.turn);
  };

  const onClickCapture = (e: MouseEvent) => {
    if (!dragged.current) return;
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <>
      <button
        ref={dim}
        type="button"
        className="dock-dim"
        inert={!open}
        tabIndex={-1}
        aria-label="Close the menu"
        onClick={() => show(false)}
      />
      <nav
        ref={nav}
        className="dock"
        aria-label={label}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onEnd}
        onPointerCancel={onEnd}
        onClickCapture={onClickCapture}
      >
        <div ref={grip} className="dock-grip" aria-hidden="true" />
        <div ref={menu} id="dock-menu" className="dock-menu" inert={!open}>
          <div ref={sheet} className="dock-sheet">
            <div ref={list} className="dock-list">
              {items.map((item, i) => {
                const second = item.title === item.name ? item.under : item.title;
                return (
                  <button key={item.title} type="button" aria-current={i === at} onClick={() => pick(i)}>
                    <strong>{item.name}</strong>
                    {second && <span>{second}</span>}
                  </button>
                );
              })}
            </div>
            <button type="button" className="dock-return" onClick={onClose}>
              Return to wallet
            </button>
          </div>
        </div>
        <div className="dock-bar">
          <button
            ref={title}
            type="button"
            className="dock-title"
            aria-expanded={open}
            aria-controls="dock-menu"
            onClick={() => show(!open)}
          >
            <span ref={strip} className="dock-strip">
              {items.map((item, i) => (
                <span key={item.title} aria-hidden={i !== at}>
                  <strong>{item.name}</strong>
                  {item.detail && <span>{item.detail}</span>}
                </span>
              ))}
            </span>
          </button>
          <button type="button" aria-label="Previous" aria-disabled={at === 0} onClick={() => pick(at - 1)}>
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M10 3L5 8l5 5" />
            </svg>
          </button>
          <button
            type="button"
            aria-label="Next"
            aria-disabled={at === items.length - 1}
            onClick={() => pick(at + 1)}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M6 3l5 5-5 5" />
            </svg>
          </button>
        </div>
        <div ref={dots} className="dock-dots" aria-hidden="true">
          {items.map((item) => (
            <span key={item.title} />
          ))}
        </div>
      </nav>
    </>
  );
}
