import { AnimationClip, Euler, MathUtils, Quaternion, QuaternionKeyframeTrack, Vector3, VectorKeyframeTrack } from 'three';
import type { KeyframeTrack, Object3D } from 'three';
import { FOLDERS } from './rig';
import type { FolderSection } from './rig';

/*
 * How things come out of the case and go back. The model's own clips go out of the pocket, across and into place in
 * turn. Here each part of a move starts well before the last one ends, so that together they make one curve, and
 * whatever is moving leans into it.
 *
 * One folder can also make way for another, both at once. The one leaving then goes up and over, while the next
 * comes forward underneath it.
 */

const { degToRad } = MathUtils;

/** When each part of a move starts and ends, in seconds. */
type Span = [start: number, end: number];
interface Path {
  /** To the furthest out of its pocket that it goes, and from there to where it ends up. */
  pull: Span;
  settle: Span;
  /** Between the case and where things are looked at. */
  across: Span;
  /** When it is clear of its neighbours, and so free to lean and sway. */
  free: Span;
  /** How far it leans at most around its own axes, which run to its right, away from the viewer, and up. In radians. */
  lean: [x: number, y: number, z: number];
  /** How far it swings off its course along the same axes, in metres. */
  sway: [x: number, y: number, z: number];
  /** When a folder's cover turns. */
  cover?: Span;
  lasts: number;
}

const FOLDER = {
  /** It ends last, as a swap is over when it is. */
  out: {
    pull: [0, 0.72],
    across: [0.42, 1.25],
    settle: [0.6, 1.5],
    cover: [0.9, 1.7],
    free: [0.45, 1.5],
    lean: [degToRad(14), degToRad(-6), 0],
    sway: [0.025, 0, 0],
    lasts: 1.7,
  },
  back: {
    cover: [0, 0.5],
    pull: [0.1, 0.95],
    across: [0.45, 1.15],
    settle: [0.85, 1.65],
    free: [0.15, 1.1],
    lean: [degToRad(-16), degToRad(7), 0],
    sway: [-0.03, 0, 0],
    lasts: 1.65,
  },
} satisfies Record<string, Path>;

/** The card slides out to the right, and turns to face the viewer on its way to the middle. */
const CARD = {
  out: {
    pull: [0, 0.55],
    across: [0.36, 1.3],
    settle: [0.5, 1.6],
    free: [0.36, 1.6],
    lean: [degToRad(16), degToRad(-14), degToRad(-42)],
    sway: [0, 0, 0.03],
    lasts: 1.65,
  },
  back: {
    pull: [0, 0.85],
    across: [0.2, 1.1],
    settle: [0.95, 1.5],
    free: [0.05, 0.95],
    lean: [degToRad(-14), degToRad(12), degToRad(-36)],
    sway: [0, 0, 0.03],
    lasts: 1.5,
  },
} satisfies Record<string, Path>;

const SWATCHES = {
  out: {
    pull: [0, 0.65],
    across: [0.4, 1.3],
    settle: [0.65, 1.55],
    free: [0.4, 1.5],
    lean: [degToRad(18), degToRad(-12), degToRad(-14)],
    sway: [0.03, 0, 0],
    lasts: 1.75,
  },
  back: {
    pull: [0.1, 0.75],
    across: [0.35, 1.15],
    settle: [0.9, 1.6],
    free: [0.2, 1.05],
    lean: [degToRad(-16), degToRad(10), degToRad(12)],
    sway: [-0.03, 0, 0],
    lasts: 1.6,
  },
} satisfies Record<string, Path>;

/**
 * The tag stays lying on the table, tied to the handle, and only its cover turns. It takes its time, to be open just as
 * the camera arrives. In seconds.
 */
const TAG = {
  out: { cover: [0, 1.35], lasts: 1.65 },
  back: { cover: [0, 1], lasts: 1.65 },
} satisfies Record<string, { cover: Span; lasts: number }>;

/** How much further out of their pockets things go than in the model, in metres, to clear what is around them. */
const EXTRA = {
  /** On the way back, a folder is already coming down as it reaches the others. */
  back: 0.05,
  /** While making way, to clear the next one and its tab. */
  over: 0.3,
  swatches: 0.03,
};
/** Where things lean about, from their origins. In metres. */
const MIDDLE = { folder: new Vector3(0, 0, 0.12), card: new Vector3(0, 0, 0.0275), swatches: new Vector3(0, 0, 0.05) };
/** Which way folder covers open. */
const HINGE = new Vector3(0, 0, -1);
/** Keyframes to the second. */
const RATE = 60;

export const leaveClip = (section: FolderSection) => `${section}_leave`;

/** Makes the clips for everything that comes out or opens, from where the model has it put away and where its own clips take it. */
export function flowingClips(model: Object3D, clips: AnimationClip[]) {
  /** Where something starts, where it ends up, and how far along the axis that it is pulled out on it goes. */
  const course = (object: string, opening: string, along: 'x' | 'z') => {
    const home = model.getObjectByName(object)!.position;
    const track = clips.find((clip) => clip.name === opening)!.tracks.find((t) => t.name === `${object}.position`)!;
    const places = Array.from({ length: track.times.length }, (_, i) => new Vector3().fromArray(track.values, i * 3));
    return { object, along, home, out: places.at(-1)!, top: Math.max(...places.map((at) => at[along])) };
  };

  const folders = FOLDERS.flatMap((section) => {
    const { home, out, top, ...rest } = course(`${section}_folder`, `${section}_open`, 'z');
    const folder = { ...rest, middle: MIDDLE.folder, hinge: `${section}_cover_pivot` };
    return [
      makeClip(`${section}_open`, FOLDER.out, { ...folder, from: home, to: out, top, opens: true }),
      makeClip(`${section}_return`, FOLDER.back, { ...folder, from: out, to: home, top: top + EXTRA.back }),
      makeClip(leaveClip(section), FOLDER.back, { ...folder, from: out, to: home, top: top + EXTRA.over }),
    ];
  });

  const card = { ...course('business_card', 'card_show', 'x'), middle: MIDDLE.card };
  const fan = { ...course('skills_fan', 'skills_open', 'z'), middle: MIDDLE.swatches };
  fan.top += EXTRA.swatches;

  const tagCover = 'about_cover_pivot.quaternion';
  const { values } = clips.find((clip) => clip.name === 'about_open')!.tracks.find((t) => t.name === tagCover)!;
  // Turned halfway round, a quaternion is its own axis
  const tagHinge = new Vector3().fromArray(values, values.length - 4).normalize();
  const tagClip = (name: string, { cover, lasts }: { cover: Span; lasts: number }, opens: boolean) =>
    new AnimationClip(name, lasts, [turning(tagCover, tagHinge, cover, lasts, opens)]);

  return [
    ...folders,
    makeClip('card_show', CARD.out, { ...card, from: card.home, to: card.out }),
    makeClip('card_hide', CARD.back, { ...card, from: card.out, to: card.home }),
    makeClip('skills_open', SWATCHES.out, { ...fan, from: fan.home, to: fan.out }),
    makeClip('skills_return', SWATCHES.back, { ...fan, from: fan.out, to: fan.home }),
    tagClip('about_open', TAG.out, true),
    tagClip('about_return', TAG.back, false),
  ];
}

interface Trip {
  object: string;
  from: Vector3;
  to: Vector3;
  /** The axis that it is pulled out of its pocket on, and how far along it goes. */
  along: 'x' | 'z';
  top: number;
  /** What it leans about. */
  middle: Vector3;
  /** A folder's cover, and whether it opens or shuts. */
  hinge?: string;
  opens?: boolean;
}

function makeClip(name: string, path: Path, { object, from, to, along, top, middle, hinge, opens }: Trip) {
  const times = timesOf(path.lasts);
  const places: number[] = [];
  const leans: number[] = [];
  for (const t of times) {
    const free = swell(t, path.free);
    const [x, y, z] = path.lean;
    const lean = new Quaternion().setFromEuler(new Euler(x * free, y * free, z * free));
    const at = new Vector3().lerpVectors(from, to, ease(t, path.across));
    at[along] = from[along] + (top - from[along]) * ease(t, path.pull) + (to[along] - top) * ease(t, path.settle);
    at.addScaledVector(new Vector3(...path.sway), free);
    at.add(middle).sub(middle.clone().applyQuaternion(lean));
    at.toArray(places, places.length);
    lean.toArray(leans, leans.length);
  }
  const tracks: KeyframeTrack[] = [
    new VectorKeyframeTrack(`${object}.position`, times, places),
    new QuaternionKeyframeTrack(`${object}.quaternion`, times, leans),
  ];
  if (hinge && path.cover) tracks.push(turning(`${hinge}.quaternion`, HINGE, path.cover, path.lasts, !!opens));
  return new AnimationClip(name, path.lasts, tracks);
}

/** A cover that opens or shuts, half a turn around its hinge. */
function turning(name: string, hinge: Vector3, span: Span, lasts: number, opens: boolean) {
  const times = timesOf(lasts);
  const turns = times.flatMap((t) => {
    const turned = ease(t, span);
    return new Quaternion().setFromAxisAngle(hinge, Math.PI * (opens ? turned : 1 - turned)).toArray();
  });
  return new QuaternionKeyframeTrack(name, times, turns);
}

const timesOf = (lasts: number) =>
  Array.from({ length: Math.ceil(lasts * RATE) + 1 }, (_, i) => Math.min(i / RATE, lasts));

const through = (time: number, [start, end]: Span) => MathUtils.clamp((time - start) / (end - start), 0, 1);

/** Sets off quickly and takes longer to settle, without a jolt at either end. */
const ease = (time: number, span: Span) => MathUtils.smootherstep(through(time, span) ** 0.8, 0, 1);

/** Grows from 0 to 1 and back. */
const swell = (time: number, span: Span) => Math.sin(Math.PI * through(time, span)) ** 2;
