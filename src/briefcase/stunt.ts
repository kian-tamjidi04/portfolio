import { MathUtils } from 'three';

/** How tall a slice of the scene the camera sees, in degrees. */
export const FOV = 27;

/** What the camera looks at during the jump, and how far away it is, on a screen of at least that shape. In metres. */
export const STUNT_TARGET = [0, 0.19, 0];
const STUNT_SHOT = { distance: 2.05, aspect: 1.7 };

/** How far away the camera goes for the jump. A narrow screen has to fit in the take-off and landing too. */
export const stuntDistance = (aspect: number) => STUNT_SHOT.distance * Math.max(1, STUNT_SHOT.aspect / aspect);

/** How far from the middle of the case the window then shows, along the line that the car takes, in metres. */
export const stuntEdge = (aspect: number) => (stuntDistance(aspect) + 0.15) * Math.tan((FOV * Math.PI) / 360) * aspect;

/** How much larger the toy car is than its model, which is 12 cm long. */
export const CAR_SCALE = 1.5;
/** The car's size in the scene, in metres. */
const CAR = { length: 0.12 * CAR_SCALE, height: 0.0367 * CAR_SCALE, wheel: 0.0095 * CAR_SCALE };

/** When each part of the run starts, in seconds: the dark first, then the car, its jump, its landing, its fading away, and the light again. */
const AT = { enter: 0.45, jump: 1.25, land: 2.22, fade: 2.18, gone: 2.55, brighten: 2.45 };
export const RUN_LASTS = 3.05;

/**
 * How far either side of the case the car takes off and lands, and how high it gets, in metres. It passes in front of
 * the lid, and even on its side stays between the rim of the case and the top of the business card's sleeve.
 */
const JUMP = { reach: 0.56, height: 0.158 };
/** Its speed over the case, in metres a second. It drives up to this, and away at it. */
const SPEED = (JUMP.reach * 2) / (AT.land - AT.jump);
/** The slowest that it comes into view. */
const SLOWEST = 0.6;
/** When it rolls, as a share of the jump. */
const ROLL = [0.14, 0.84];
/** How much of the slope that it flies along its nose follows. */
const NOSE = 0.38;
/** How far the body sinks on its wheels as it lands, in the model's own metres, and how quickly it recovers. */
const DIP = { depth: 0.003, fades: 7, bounces: 20 };

/** Where the car is at a moment, in metres and radians. */
export interface CarPose {
  /** Whether it is out on the table at all, and how solid it is, from 0 to 1. */
  shown: boolean;
  solid: number;
  /** The point on the ground under its middle, or that high above it. It never leaves the line across the case. */
  x: number;
  y: number;
  /** How far its nose is up, and how far it has rolled to its right. Both are about its middle. */
  pitch: number;
  roll: number;
  /** How far its wheels have turned. */
  wheels: number;
  /** How far its body has sunk on its wheels. */
  dip: number;
  /** How strong its jets are, from 0 to 1. */
  jets: number;
  /** How dark the room is for it, from 0 to 1. */
  dim: number;
}

/** What the lights and the page need to know of the run. */
export interface Show {
  dim: number;
  /** How solid the car is, which its spotlight fades along with. */
  solid: number;
  x: number;
  y: number;
}

/** The height of the car's middle when it is on the ground. It turns about this. */
export const MIDDLE = CAR.height / 2;

/** The jump's height, from 0 to 1, and its slope, from -1 at take-off to 1 at landing. It is flat over the case, and leaves and meets the table gently. */
function arc(u: number) {
  const left = 1 - u ** 4;
  return { up: left ** 2, slope: -8 * left * u ** 3 };
}

/** Where the car is, a number of seconds into the run. `edge` is how far from the middle the window shows, in metres. */
export function carAt(time: number, edge: number): CarPose {
  const dim = MathUtils.smoothstep(time, 0, AT.enter) * (1 - MathUtils.smoothstep(time, AT.brighten, RUN_LASTS));
  // All but gone by the time it would reach the edge of the window
  const solid = 1 - MathUtils.smoothstep(time, AT.fade, AT.gone);
  const pose: CarPose = { shown: true, solid, x: 0, y: 0, pitch: 0, roll: 0, wheels: 0, dip: 0, jets: 0, dim };

  if (time < AT.jump) {
    const lasts = AT.jump - AT.enter;
    const start = Math.max(edge + CAR.length, JUMP.reach + ((SPEED + SLOWEST) / 2) * lasts);
    // Steadily faster, to reach the jump at just the right speed
    const gain = 2 * (SPEED - (start - JUMP.reach) / lasts);
    const left = AT.jump - time;
    pose.shown = time >= AT.enter;
    pose.x = -JUMP.reach - SPEED * left + (gain / lasts / 2) * left ** 2;
  } else if (time < AT.land) {
    const through = (time - AT.jump) / (AT.land - AT.jump);
    const u = through * 2 - 1;
    const { up, slope } = arc(u);
    pose.x = u * JUMP.reach;
    pose.y = up * JUMP.height;
    // Only once its tail has the room to swing down, and level again in time to land on all its wheels
    pose.pitch = Math.atan((slope * JUMP.height) / JUMP.reach) * NOSE * MathUtils.smoothstep(up, 0, 0.15);
    pose.roll = MathUtils.smootherstep(through, ROLL[0], ROLL[1]) * Math.PI * 2;
    // Full on the way up, easing off at the top, and again to soften the landing
    const edges = MathUtils.smoothstep(through, 0, 0.06) * (1 - MathUtils.smoothstep(through, 0.94, 1));
    pose.jets = edges * (0.6 + 0.4 * Math.abs(u));
  } else {
    const since = time - AT.land;
    pose.shown = time < AT.gone;
    pose.x = JUMP.reach + SPEED * since;
    pose.dip = DIP.depth * Math.exp(-DIP.fades * since) * Math.sin(DIP.bounces * since);
  }
  pose.wheels = pose.x / CAR.wheel;
  return pose;
}
