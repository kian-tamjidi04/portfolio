import { animate, cubicBezier } from 'framer-motion';
import type { AnimationPlaybackControls } from 'framer-motion';
import type { DockHandle } from './Dock';
import { CHANGE, RESIST, SLOP, TIME, TURN, calm, near } from './turn';

/*
 * How a deck moves. Every change is one number, its share from 0 to 1. A tap runs it whole, and a finger
 * scrubs it and lets it finish from there. This draws straight to the page, and React hears once it lands.
 */

/** Pixels of the finger that make a whole change. */
const REACH = 244;
/** What the card behind does as it is covered: how far it drops, in pixels, and how much smaller it gets. */
const BEHIND = { drop: 7, shrink: 0.055 };
/** Pixels that the old words ease away by, and that the new ones come in from. */
const EASE_OFF = { out: 28, in: 44 };

interface Place {
  item: number;
  part: number;
}

interface Change {
  from: Place;
  to: Place;
  /** 1 to go on, and -1 to go back. */
  way: number;
  /** The side that the words ease off to. */
  side: number;
  share: number;
  /** The height of the words, before and after. */
  heights: [number, number];
  /** How far down the page was. */
  top: number;
}

export interface DeckHandle {
  /** Goes to an item, and to its first part unless it is told another. */
  go: (item: number, part?: number) => boolean;
  /** Follows a finger that has gone this far across. */
  drag: (x: number) => void;
  drop: (x: number, cancelled: boolean) => void;
  /** Finishes a change that is still moving. */
  settle: () => void;
  moving: () => boolean;
}

/** Eases in and out, from 0 to 1. */
const soft = (value: number) => {
  const x = Math.max(0, Math.min(1, value));
  return x * x * (3 - 2 * x);
};

/** Slides the words sideways as they fade. */
function fade({ style }: HTMLElement, opacity: number, x: number) {
  style.opacity = String(Math.max(0, opacity));
  style.transform = `translate3d(${x}px, 0, 0)`;
}

/** Brings a deck to life. Its markup is in Deck.tsx. What is around it isn't on the page yet as it starts. */
export function moveDeck(
  root: HTMLElement,
  scroller: () => HTMLElement,
  dock: () => DockHandle | null,
  onLand: (item: number, part: number) => void,
): DeckHandle & { stop: () => void } {
  const find = (selector: string) => [...root.querySelectorAll<HTMLElement>(selector)];
  const [slot] = find('.deck-cards');
  const [stage] = find('.deck-stage');
  const cards = find('.deck-card');
  const panels = cards.map((_, i) => find(`[data-panel='${i}']`));
  const parts = panels[0].length;
  const toggle = find('.deck-switch').at(0);
  const names = find('.deck-names');

  let at: Place = { item: 0, part: 0 };
  let running: AnimationPlaybackControls | undefined;
  let land: (() => void) | null = null;
  /** What a finger is moving. There is no change past either end. */
  let pull: { step: number; change: Change | null } | null = null;

  /** Slides the switch's metal thumb, and changes the names on it with the item. */
  const slide = (from: Place, to: Place, share: number) => {
    toggle?.style.setProperty('--spot', String(from.part + (to.part - from.part) * share));
    for (const { children } of names) near(children, from.item, to.item, share);
  };

  /** Leaves the deck to the stylesheet, which shows only the current card and words. */
  const rest = () => {
    for (const element of [slot, stage, ...cards, ...panels.flat()]) element.removeAttribute('style');
    cards.forEach((card, i) => card.toggleAttribute('data-on', i === at.item));
    panels.forEach((row, i) =>
      row.forEach((panel, j) => panel.toggleAttribute('data-on', i === at.item && j === at.part)),
    );
    slide(at, at, 0);
  };

  /**
   * Draws the next card across over this one, from the right, or back off it. The one behind settles first: it steps back
   * into shade, and its lettering goes before the new edge gets there. It ends up wholly covered.
   */
  const deal = ({ from, to, way, share }: Change) => {
    const [over, under] = way > 0 ? [cards[to.item], cards[from.item]] : [cards[from.item], cards[to.item]];
    const up = way > 0 ? share : 1 - share;
    const back = soft(up / 0.8);
    const midway = Math.sin(Math.PI * up);
    over.style.visibility = under.style.visibility = 'inherit';
    over.style.zIndex = '2';
    // At its furthest, its left edge is at the screen's right edge, as the card is in the middle
    over.style.transform = `translate3d(calc(${1 - up} * (50vw + 50%)), 0, 0)`;
    over.style.setProperty('--lip', String(midway));
    under.style.zIndex = '1';
    under.style.transform = `translate3d(0, ${BEHIND.drop * back}px, 0) scale(${1 - BEHIND.shrink * back})`;
    under.style.setProperty('--dim', String(back));
    under.style.setProperty('--letters', String(1 - soft(up / 0.42)));
  };

  const paint = (change: Change, share: number, sliding = false) => {
    const { from, to, side, heights, top } = change;
    change.share = share;
    // The old words go before the new ones come
    fade(panels[from.item][from.part], 1 - 2.2 * share, EASE_OFF.out * side * share);
    fade(panels[to.item][to.part], 2 * share - 1, -EASE_OFF.in * side * (1 - share));
    stage.style.height = `${heights[0] + (heights[1] - heights[0]) * share}px`;
    slide(from, to, share);
    if (from.item === to.item) return;
    deal(change);
    dock()?.paint(from.item, to.item, share, 0, sliding);
    scroller().scrollTop = top * (1 - share);
  };

  /** Sets up a change, or gives null if there is nothing there. */
  const begin = (item: number, part: number): Change | null => {
    const panel = panels[item]?.[part];
    if (!panel || (item === at.item && part === at.part)) return null;
    const way = Math.sign(item === at.item ? part - at.part : item - at.item);
    const before = panels[at.item][at.part].offsetHeight;
    panel.style.display = 'flow-root';
    return {
      from: at,
      to: { item, part },
      way,
      // The words move with the card, and between parts, with the switch's thumb
      side: item === at.item ? way : -way,
      share: 0,
      heights: [before, panel.offsetHeight],
      top: scroller().scrollTop,
    };
  };

  /** Takes a change on to its end, or back to where it began. */
  const run = (change: Change, end: 0 | 1, swiped: boolean) => {
    const turns = change.from.item !== change.to.item;
    if (turns) dock()?.aim(end ? change.to.item : change.from.item, swiped);
    land = () => {
      running?.stop();
      land = null;
      if (end) at = change.to;
      rest();
      if (turns) {
        dock()?.paint(at.item, at.item, 0);
        if (end) scroller().scrollTop = 0;
      }
      if (end) onLand(at.item, at.part);
    };
    if (calm()) {
      land();
      return;
    }
    running = animate(change.share, end, {
      duration: (turns ? TIME.turn : TIME.part) / 1000,
      ease: cubicBezier(...TURN[swiped ? 'swipe' : 'tap']),
      onUpdate: (share) => paint(change, share),
      onComplete: () => land?.(),
    });
  };

  const settle = () => {
    if (land) land();
    else running?.stop();
  };

  const go = (item: number, part = 0) => {
    settle();
    const change = begin(item, part);
    if (!change) return false;
    paint(change, 0);
    run(change, 1, false);
    return true;
  };

  /** Across the words changes part where there are any, and across the card or the dock changes item. */
  const drag = (x: number, words = false) => {
    const step = x < 0 ? 1 : -1;
    if (pull?.step !== step) {
      settle();
      if (pull?.change) rest();
      const change = words && parts > 1 ? begin(at.item, at.part + step) : begin(at.item + step, 0);
      // The words go with the finger
      if (change) change.side = -step;
      pull = { step, change };
    }
    if (pull.change) paint(pull.change, Math.min(1, Math.abs(x) / REACH), true);
    else if (!words) dock()?.paint(at.item, at.item, 0, x * RESIST, true);
  };

  const drop = (x: number, cancelled: boolean) => {
    if (!pull) return;
    const { change } = pull;
    pull = null;
    if (change) {
      run(change, !cancelled && Math.abs(x) > CHANGE ? 1 : 0, true);
      return;
    }
    dock()?.aim(at.item, true);
    running = animate(x * RESIST, 0, {
      duration: calm() ? 0 : TIME.give / 1000,
      ease: cubicBezier(...TURN.swipe),
      onUpdate: (give) => dock()?.paint(at.item, at.item, 0, give),
    });
  };

  /** Listens for a finger going sideways, and leaves up and down to the page's own scrolling. */
  const track = (element: HTMLElement, words: boolean, signal: AbortSignal) => {
    let finger: { id: number; x: number; y: number; across: boolean } | null = null;
    const onDown = (e: PointerEvent) => {
      // A mouse selects the words instead
      if (e.button || finger || (words && e.pointerType === 'mouse')) return;
      settle();
      finger = { id: e.pointerId, x: e.clientX, y: e.clientY, across: false };
    };
    const onMove = (e: PointerEvent) => {
      if (finger?.id !== e.pointerId) return;
      const [x, y] = [e.clientX - finger.x, e.clientY - finger.y];
      if (!finger.across) {
        if (Math.hypot(x, y) < SLOP) return;
        if (Math.abs(x) <= Math.abs(y)) {
          finger = null;
          return;
        }
        finger.across = true;
        element.setPointerCapture(e.pointerId);
      }
      drag(x, words);
    };
    const onEnd = (e: PointerEvent) => {
      if (finger?.id !== e.pointerId) return;
      const { x, across } = finger;
      finger = null;
      if (across) drop(e.clientX - x, e.type === 'pointercancel');
    };
    element.addEventListener('pointerdown', onDown, { signal });
    element.addEventListener('pointermove', onMove, { signal });
    element.addEventListener('pointerup', onEnd, { signal });
    element.addEventListener('pointercancel', onEnd, { signal });
  };

  const listeners = new AbortController();
  track(slot, false, listeners.signal);
  track(stage, true, listeners.signal);
  rest();

  return {
    go,
    drag,
    drop,
    settle,
    moving: () => !!land || !!pull,
    stop: () => {
      listeners.abort();
      running?.stop();
    },
  };
}
