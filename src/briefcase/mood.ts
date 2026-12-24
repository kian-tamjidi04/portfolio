/** How dark the room is, from 0 to 1. The scene works it out on every frame, and the lights follow. */
export interface Mood {
  /** Around an open folder. */
  dark: number;
  /** Around something that the pointer is on. */
  hush: number;
}

/** The share of the light that goes while the pointer is on something. */
export const HUSH = 0.5;
