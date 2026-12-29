/* The timing and easing that the dock and the deck of cards share. */

/** Pixels a finger moves before it is a slide and not a tap. */
export const SLOP = 7;
/** Pixels sideways that change the item, or the part of one. */
export const CHANGE = 60;
/** How much still gives past the first and last names. */
export const RESIST = 0.25;

type Curve = [number, number, number, number];
/** To change item. A tap goes slow, fast, slow, and a swipe carries on from a finger that has it moving. */
export const TURN: Record<'tap' | 'swipe', Curve> = { tap: [0.6, 0, 0.2, 1], swipe: [0.25, 0.5, 0.2, 1] };
/** Milliseconds to change item, which is --turn in the stylesheet, to change part, and to spring back from an end. */
export const TIME = { turn: 600, part: 420, give: 400 };

export const css = (curve: Curve) => `cubic-bezier(${curve.join(', ')})`;
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Sets how near each item is to being the current one, from 0 to 1, for the stylesheet to draw. */
export function near(elements: Iterable<Element>, at: number, to = at, share = 0) {
  [...elements].forEach((element, i) => {
    const value = i === at ? (to === at ? 1 : 1 - share) : i === to ? share : 0;
    (element as HTMLElement).style.setProperty('--near', String(value));
  });
}
