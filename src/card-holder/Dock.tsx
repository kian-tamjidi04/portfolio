import { useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import type { MouseEvent, PointerEvent, Ref, RefObject } from 'react';
import type { DeckHandle } from './deckMotion';
import type { Item } from './items';
import { CHANGE, RESIST, SLOP, TIME, TURN, calm, css, near } from './turn';

/** Pixels up or down that open or close the menu. */
const OPEN = 50;
/** Pixels over which one dot gives way to the next, and one name or group of skills to another. */
const HANDOVER = 170;
/** How far the page moves for each pixel of the finger. */
const PAGE = 1.6;
/** The menu's milliseconds and easing, and how much it still gives past its top. */
const MENU = { time: 320, ease: 'cubic-bezier(.2, .8, .2, 1)', resist: 0.15 };

export interface DockHandle {
  /** Goes to an item, closing the menu if it is open. */
  pick: (to: number) => void;
  /** Draws the names and dots part of the way between two items, for a deck. `give` is a pull past the end. */
  paint: (from: number, to: number, share: number, give?: number, sliding?: boolean) => void;
  /** Sets the arrows off for the item that a deck is on its way to. */
  aim: (to: number, swiped: boolean) => void;
}

interface DockProps {
  ref: Ref<DockHandle>;
  label: string;
  items: Item[];
  at: number;
  open: boolean;
  /** Holds the pages, or the groups of skills, that move with the dock. */
  scroller: RefObject<HTMLElement | null>;
  /** Moves the items itself, in place of the pages. */
  deck?: RefObject<DeckHandle | null>;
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

/** Has each arrow fade as the end that it leads to comes near. */
function arrows(dots: HTMLElement, at: number, to = at, share = 0) {
  const { style } = dots.parentElement!;
  const nearness = (i: number) => String(i === to ? (to === at ? 1 : share) : i === at ? 1 - share : 0);
  style.setProperty('--at-first', nearness(0));
  style.setProperty('--at-last', nearness(dots.children.length - 1));
}

/** Draws the dots, and the arrows in step with them. */
function mark(dots: HTMLElement, at: number, to = at, share = 0) {
  near(dots.children, at, to, share);
  arrows(dots, at, to, share);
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
export function Dock({ ref, label, items, at, open, scroller, deck, onTurn, onOpen, onClose }: DockProps) {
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
    nav.current!.parentElement!.style.setProperty('--turn-ease', css(swiped ? TURN.swipe : TURN.tap));

  // Once an item has arrived, as a layout effect so that it never shows out of place
  useLayoutEffect(() => {
    // A deck may have been taken on again already, and puts things in their place itself
    if (deck?.current?.moving()) return;
    arrive(scroller.current!, strip.current!, dots.current!, at);
  }, [at, scroller, deck]);

  useEffect(() => () => clearTimeout(timer.current), []);

  /** Sets the menu's height, and dims the page in step. */
  const lift = (height: number, soft = false) => {
    const time = soft && !calm() ? MENU.time : 0;
    const [m, d, g] = [menu.current!.style, dim.current!.style, grip.current!.style];
    const share = Math.min(1, height / sheet.current!.offsetHeight);
    m.transition = `height ${time}ms ${MENU.ease}, visibility 0s ${height > 0 ? 0 : time}ms`;
    m.height = `${height}px`;
    // Not 'visible', which would show the menu through a page that is hidden behind its card
    m.visibility = height > 0 ? 'inherit' : 'hidden';
    d.transition = `opacity ${time}ms ${MENU.ease}`;
    d.opacity = String(share);
    d.pointerEvents = height > 10 ? 'auto' : 'none';
    g.transition = `transform ${time}ms ${MENU.ease}`;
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
    if (deck) {
      if (open) show(false);
      deck.current!.go(to);
      return;
    }
    if (land.current || to < 0 || to >= items.length) return;
    if (open) show(false);
    if (to !== at) turn(to);
  };
  const paint: DockHandle['paint'] = (from, to, share, give = 0, sliding = false) => {
    nav.current!.parentElement!.toggleAttribute('data-sliding', sliding);
    near(dots.current!.children, from, to, share);
    near(strip.current!.children, from, to, share);
    line(strip.current!, from + (to - from) * share, give);
  };
  const aim = (to: number, swiped: boolean) => {
    pace(swiped);
    arrows(dots.current!, to);
    nav.current!.parentElement!.removeAttribute('data-sliding');
  };
  useImperativeHandle(ref, () => ({ pick, paint, aim }));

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
      if (!list.current) return; // the page has just closed
      const { style, scrollHeight, clientHeight } = list.current;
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
    deck?.current?.settle();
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
      lift(height > full ? full + (height - full) * MENU.resist : Math.max(0, height));
      return;
    }
    if (deck) {
      deck.current!.drag(x);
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
      line(strip.current!, at, x * RESIST);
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
    if (deck) {
      deck.current!.drop(x, cancelled);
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
