import { links, name } from './pages';

/**
 * The business card as designed: artboard 65.3 of the "Contact Me business card" canvas. All in the artboard's own
 * pixels, and shared by the live card (ContactCard.tsx) and the one printed in the 3D scene (cardPrint.ts), so that
 * one can take over from the other unseen. The numbers are the design's, optically adjusted. Don't round them.
 */
export const CARD = { width: 1024, height: 665, radius: 16 };

export const COLOURS = { dark: '#292217', light: '#f7f1e3', blue: '#347fc6' };

/** The same at every size, unlike the site's. contactCard.css has it too. */
export const WORD_SPACING = '1.12px';

export const NAME = { text: name, left: 48.875, top: 334.2, size: 145, line: 145 };

/** The two titles, which switch between the designer's card and the engineer's. */
export const TITLES = { text: ['Design', 'Engineer'], left: 53.625, top: 503.25, gap: 50, size: 83, line: 100, faded: 0.55 };

/** Each word is nudged so that its ink, not its box, lines up with the guide. */
export const CONTACT = {
  left: 56.663,
  top: 35.705,
  size: 43.5,
  line: 79,
  links: [
    { text: 'LinkedIn', nudge: 0 },
    { text: 'Email', nudge: 0 },
    { text: 'GitHub', nudge: 0.989 },
  ].flatMap(({ text, nudge }) => {
    const link = links.find((l) => l.platform === text);
    return link ? [{ text, nudge, href: link.href }] : [];
  }),
};

export const MONOGRAM = { left: 773, top: 60, width: 191, weight: 9 / 137 };

/** Where the outer guides cross, and how they fade: each stop's place along the card, and its opacity. */
export const GUIDES = {
  weight: 3,
  opacity: 0.9,
  across: {
    at: [58.5, 252.5],
    to: CARD.width,
    stops: [
      [0, 0], [0.0137, 0.42], [0.0283, 0.74], [0.043, 0.93], [0.0571, 1],
      [0.9429, 1], [0.957, 0.93], [0.9717, 0.74], [0.9863, 0.42], [1, 0],
    ],
  },
  outer: {
    at: [58.5, 965.5],
    to: CARD.height,
    stops: [[0, 1], [0.3789, 1], [0.6015, 0.85], [0.782, 0.62], [0.9023, 0.36], [1, 0]],
  },
  /** Stops above the name. */
  middle: {
    at: [771.5],
    to: 344,
    stops: [[0, 1], [0.7326, 1], [0.8198, 0.72], [0.9128, 0.3], [1, 0]],
  },
};

/** The selection box: its line, its handles, and how far it stands off a word's ink, for a title and for a link. */
export const FRAME = {
  weight: 5,
  handle: { size: 16, weight: 4 },
  title: { across: 22, down: 27 },
  link: { across: 17, down: 15 },
  /** How much of the guides it clears around itself: the handles reach 10 past it, and 5 more is clear air. */
  clear: 15,
};

export interface Ink {
  left: number;
  right: number;
  /** The middle and the height of its capitals. */
  middle: number;
  capitals: number;
}

const FONT = '600 {}px "Plus Jakarta Sans", system-ui, sans-serif';

/** The inked shape of a word in a box, as the frame centres on what is seen and not on the line of text. */
export function inkOf(pen: CanvasRenderingContext2D, text: string, size: number, box: { x: number; y: number; w: number; h: number }) {
  pen.font = FONT.replace('{}', String(size));
  const word = pen.measureText(text);
  const capitals = pen.measureText('E').actualBoundingBoxAscent;
  const baseline = box.y + box.h / 2 + (word.fontBoundingBoxAscent - word.fontBoundingBoxDescent) / 2;
  const ink: Ink = {
    left: box.x - word.actualBoundingBoxLeft,
    right: box.x + box.w - (word.width - word.actualBoundingBoxRight),
    middle: baseline - capitals / 2,
    capitals,
  };
  return { ...ink, baseline };
}
