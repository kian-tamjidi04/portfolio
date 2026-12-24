import type { SyntheticEvent } from 'react';

const stop = (e: SyntheticEvent) => e.stopPropagation();

/** Keeps clicks and drags on a page from also reaching the 3D scene behind it. */
export const inert = { onClick: stop, onPointerDown: stop, onPointerUp: stop, onWheel: stop };
