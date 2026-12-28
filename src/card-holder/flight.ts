import { MathUtils } from 'three';
import data from './card-animations.json';

/*
 * A card's journey is one number: 0 in its slot, 1 as a full page. Up to EDGE it is the 3D card, which
 * lifts out, comes forward and turns. At EDGE it is side-on, so nobody sees the page take its place.
 * The page then finishes the turn and grows to fill the screen. Closing is the same thing backwards.
 */
export const EDGE = 0.62;
/** How much of the journey the page takes to finish the card's turn, which starts this long before EDGE. */
export const TURN = 0.28;

export const FOV = 26;
const [cardWidth, cardHeight] = data.card.size_m;
const [holderWidth, holderHeight] = data.holder.size_m;

let measured = { key: '', edge: 0, top: 0, bottom: 0 };

/**
 * The room that the name and role take above the holder, and the hint and the contact links below it, in
 * pixels. Measured, as it depends on the phone's safe areas, but only once for each size of screen.
 */
function room(width: number, height: number) {
  const key = `${width} ${height}`;
  if (measured.key === key) return measured;
  const name = document.querySelector('.card-holder-name')!.getBoundingClientRect();
  const links = document.querySelector('.card-holder-links')!.getBoundingClientRect();
  // The hint is 21 tall. It and the holder have the same gaps as in card-holder.css.
  const hint = height <= 500 ? 4 + 21 + 4 : 12 + 21 + 12;
  measured = { key, edge: name.top, top: name.bottom + 12, bottom: height - links.top + hint };
  return measured;
}

/** Where things go on a screen of this size. Distances are in metres and the card's size in pixels. */
export function fit(width: number, height: number) {
  const { edge, top, bottom } = room(width, height);
  const spread = 2 * Math.tan(MathUtils.degToRad(FOV / 2));
  // Pixels to the metre, for the holder and for a card in front of it as it turns
  const scale = Math.min((height - top - bottom) / holderHeight, (0.84 * width) / holderWidth);
  const near = Math.max(scale * 1.14, Math.min((0.66 * width) / cardWidth, (0.72 * height) / cardHeight));
  const distance = height / (spread * scale);
  return {
    distance,
    holderY: (bottom - top) / 2 / scale,
    /** The highest that a card's top edge may look to go, as far from the screen's edge as the name is. */
    ceiling: (height / 2 - edge) / scale,
    cardZ: distance - height / (spread * near),
    card: { width: cardWidth * near, height: cardHeight * near, radius: data.card.cornerRadius_m * near },
    /** The camera's perspective, as CSS measures it. */
    perspective: height / spread,
  };
}

/**
 * Puts the page at its place in the journey. `anchor` is the part of the page that stays in view while
 * it is card-shaped: 0 for its top, 0.5 for its middle.
 */
export function placePage(page: HTMLElement, at: number, anchor: number, fade: boolean) {
  const { style } = page;
  if (fade) {
    style.opacity = String(at);
    return;
  }
  style.visibility = at > EDGE ? 'visible' : 'hidden';
  if (at === 1) {
    style.transform = style.clipPath = '';
    return;
  }
  const { offsetWidth: width, offsetHeight: height } = page;
  const { card, perspective } = fit(width, height);
  // Squared, so that it neither grows nor shrinks as the card takes over
  const grown = Math.max(0, (at - EDGE) / (1 - EDGE)) ** 2;
  const shown = {
    width: MathUtils.lerp(card.width, width, grown),
    height: MathUtils.lerp(card.height, height, grown),
  };
  // The page keeps its layout and is only scaled, with what doesn't fit the shape cut off
  const scale = Math.max(shown.width / width, shown.height / height);
  const side = (width - shown.width / scale) / 2;
  const spare = height - shown.height / scale;
  const radius = (card.radius * Math.min(1, (1 - grown) * 8)) / scale;
  const angle = -90 * (1 - Math.min(1, (at - EDGE) / TURN)) ** 2;
  style.transform = `perspective(${perspective}px) rotateY(${angle}deg) scale(${scale}) translateY(${spare * (0.5 - anchor)}px)`;
  style.clipPath = `inset(${spare * anchor}px ${side}px ${spare * (1 - anchor)}px round ${radius}px)`;
}
