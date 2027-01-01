/** How dark the room is, from 0 to 1. The scene works it out on every frame, and the lights follow. */
export interface Mood {
  /** Around whatever is out. */
  dark: number;
  /** Which of them the spotlight is for. */
  lit: 'card' | 'folder' | 'tag' | 'swatches';
  /** Around something that the pointer is on. */
  hush: number;
}

/** How dark the page behind the scene gets for the toy car, next to how dark it gets around an open folder. */
export const STUNT_GLOOM = 0.8;

/** The share of the light that goes while the pointer is on something. */
export const HUSH = 0.5;

/**
 * How strong the business card's spotlight is, next to a folder's. At full strength the pale lining around the card
 * would outshine it. The card itself is brightened to make up for it.
 */
export const CARD_BEAM = 0.22;
