import { CARD, FRAME, inkOf } from './cardDesign';
import type { Ink } from './cardDesign';
import { unpin } from './pin';

/** A value on its way to a target, and how fast it is going. */
interface Spring {
  at: number;
  speed: number;
  to: number;
}
const spring = (at: number): Spring => ({ at, speed: 0, to: at });

/** Stiffness and damping. The box's leading edge is quicker than its trailing one, so that it stretches as it goes. */
const LEADING = [270, 28] as const;
const TRAILING = [165, 22] as const;
const SETTLING = [220, 26] as const;
const MORPH = [190, 20] as const;
const POINTER = [1500, 78] as const;
const ROOM = [300, 28] as const;

/** Where the drawn cursor waits while there is no pointer on the card. */
const IDLE = { x: 862, y: 540 };
/** The engineer's outline of the links. It makes room for the chevrons only while the pointer or the keyboard is in it. */
const OUTLINE = { left: 60, right: 231.3, top: 44, bottom: 267, next: 757, pad: { left: 12, right: 18 }, more: { left: 20, right: 26 } };

export interface LiveCard {
  /** Puts the cursor back under the pointer, after the card itself has moved. */
  follow: () => void;
  stop: () => void;
}

/** Everything on the card that answers to the pointer or the keyboard, as in the artboard. */
export function bringToLife(root: HTMLElement): LiveCard {
  const one = <T extends Element>(selector: string) => root.querySelector<T>(selector)!;
  const all = <T extends Element>(selector: string) => [...root.querySelectorAll<T>(selector)];
  const links = all<HTMLElement>('.cc-link');
  const titles = all<HTMLElement>('.cc-title');
  const mark = one<SVGElement>('.cc-mark');
  const leftHalf = one('.cc-frame-left');
  const rightHalf = one('.cc-frame-right');
  const handles = one<SVGElement>('.cc-handles');
  const corners = all('.cc-handles rect');
  const cursor = one<HTMLElement>('.cc-cursor');
  const you = one<HTMLElement>('.cc-you');
  const cut = one('.cc-cut');
  const outline = one('.cc-outline');
  const gap = one('.cc-gap');

  const stopping = new AbortController();
  const { signal } = stopping;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const pen = document.createElement('canvas').getContext('2d')!;

  let engineer = false;
  /** The link that the pointer or the keyboard is on. */
  let link = -1;
  /** What the pointer is over: something named, or the card itself. Null while it is off the card. */
  let over: Element | null = null;
  let pointer: { clientX: number; clientY: number } | null = null;
  let on = { x: 0, y: 0 };

  const box = { left: spring(0), right: spring(0), top: spring(0), bottom: spring(0), middle: spring(0), capitals: spring(30) };
  /** How far the frame stands off to the sides. */
  const across = spring(18);
  const morph = spring(0);
  const x = spring(IDLE.x);
  const y = spring(IDLE.y);
  const youX = spring(0);
  const youY = spring(0);
  const room = spring(0);

  /** Moves a spring on, and says whether it is still moving. */
  const move = (s: Spring, [stiffness, damping]: readonly [number, number], dt: number) => {
    if (still.matches) {
      s.at = s.to;
      s.speed = 0;
      return false;
    }
    for (let i = 0; i < 4; i++) {
      s.speed += ((stiffness * (s.to - s.at) - damping * s.speed) * dt) / 4;
      s.at += (s.speed * dt) / 4;
    }
    return Math.abs(s.to - s.at) > 0.02 || Math.abs(s.speed) > 0.05;
  };

  const inks = new Map<HTMLElement, Ink>();
  const measure = () => {
    // Laid flat for a moment, as a box measured in perspective isn't the size that it was laid out
    const { transform } = root.style;
    root.style.transform = 'none';
    const page = root.getBoundingClientRect();
    const zoom = page.width / CARD.width || 1;
    for (const word of [...links, ...titles]) {
      const { left, top, width, height } = word.getBoundingClientRect();
      const at = { x: (left - page.left) / zoom, y: (top - page.top) / zoom, w: width / zoom, h: height / zoom };
      inks.set(word, inkOf(pen, word.textContent.trim(), parseFloat(getComputedStyle(word).fontSize), at));
    }
    root.style.transform = transform;
  };

  /** Sends the frame to the link in hand, or else to the title that is on. */
  const aim = () => {
    const ink = inks.get(link >= 0 ? links[link] : titles[engineer ? 1 : 0])!;
    const { down } = link >= 0 ? FRAME.link : FRAME.title;
    box.left.to = ink.left;
    box.right.to = ink.right;
    box.middle.to = ink.middle;
    box.capitals.to = ink.capitals;
    box.top.to = ink.middle - ink.capitals / 2 - down;
    box.bottom.to = ink.middle + ink.capitals / 2 + down;
    across.to = link >= 0 ? FRAME.link.across : FRAME.title.across;
    label();
  };
  /** The cursor's name tag, which gets out of the way of anything that can be pressed, and of the monogram. */
  const label = () => {
    const hidden = link >= 0 || over === mark || (over !== null && titles.some((title) => title === over));
    you.style.opacity = hidden ? '0' : '1';
    youX.to = Math.min((over ? 1012 : 964) - you.offsetWidth, x.at + (engineer ? 28 : 26));
    youY.to = Math.min(612, y.at + (engineer ? 22 : 26));
  };

  const draw = () => {
    const k = morph.at;
    const [l, r, t, b] = [box.left.at - across.at, box.right.at + across.at, box.top.at, box.bottom.at];
    const [c, m] = [(l + r) / 2, (t + b) / 2];
    const half = box.capitals.at / 2;
    const reach = box.capitals.at * 0.37;
    const off = 9 + 3 * Math.min(1, Math.max(0, (box.capitals.at - 32) / 26));
    const [before, after] = [box.left.at - off, box.right.at + off];
    const [up, mid, down] = [box.middle.at - half, box.middle.at, box.middle.at + half];
    // Each half of the frame has five points, which bend into a chevron
    const path = (points: [from: [number, number], to: [number, number]][]) =>
      `M${points.map(([p, q]) => p.map((v, i) => (v + (q[i] - v) * k).toFixed(1)).join(' ')).join('L')}`;
    const side = (edge: number, end: number, tip: number) =>
      path([
        [[c, t], [end, up]],
        [[edge, t], [end, up]],
        [[edge, m], [tip, mid]],
        [[edge, b], [end, down]],
        [[c, b], [end, down]],
      ]);
    leftHalf.setAttribute('d', side(l, before, before - reach));
    rightHalf.setAttribute('d', side(r, after, after + reach));
    [[l, t], [r, t], [l, b], [r, b]].forEach(([cx, cy], i) => {
      corners[i].setAttribute('x', String(cx - FRAME.handle.size / 2));
      corners[i].setAttribute('y', String(cy - FRAME.handle.size / 2));
    });
    handles.style.opacity = k < 0.1 ? '1' : '0';
    cursor.style.transform = `translate(${x.at}px,${y.at}px)`;
    you.style.transform = `translate(${youX.at}px,${youY.at}px)`;

    // The guides part around the frame
    const [cutLeft, cutTop] = [l - FRAME.clear, t - FRAME.clear];
    cut.setAttribute('x', cutLeft.toFixed(2));
    cut.setAttribute('y', cutTop.toFixed(2));
    cut.setAttribute('width', Math.max(0, r + FRAME.clear - cutLeft).toFixed(2));
    cut.setAttribute('height', Math.max(0, b + FRAME.clear - cutTop).toFixed(2));
  };

  const makeRoom = (dt: number) => {
    const { left, right, top, bottom, next, pad, more } = OUTLINE;
    const open = room.at / 100;
    const [before, after] = [pad.left + more.left * open, pad.right + more.right * open];
    const within = over !== null && on.x > left - before && on.x < right + after && on.y > top && on.y < bottom;
    room.to = engineer && (within || link >= 0) ? 100 : 0;
    const moving = move(room, ROOM, dt);
    outline.setAttribute('x', (left - before).toFixed(2));
    outline.setAttribute('width', (right - left + before + after).toFixed(2));
    gap.setAttribute('x', (right + after).toFixed(2));
    gap.setAttribute('width', (next - right - after).toFixed(2));
    return moving;
  };

  const step = (dt: number) => {
    const rightwards = box.right.to > box.right.at;
    const downwards = box.bottom.to > box.bottom.at;
    const moving = [
      move(box.left, rightwards ? TRAILING : LEADING, dt),
      move(box.right, rightwards ? LEADING : TRAILING, dt),
      move(box.top, downwards ? TRAILING : LEADING, dt),
      move(box.bottom, downwards ? LEADING : TRAILING, dt),
      move(box.middle, SETTLING, dt),
      move(box.capitals, SETTLING, dt),
      move(across, SETTLING, dt),
      move(morph, MORPH, dt),
      move(x, POINTER, dt),
      move(y, POINTER, dt),
    ];
    label();
    moving.push(move(youX, POINTER, dt), move(youY, POINTER, dt), makeRoom(dt));
    draw();
    return moving.some(Boolean);
  };

  let frame = 0;
  let last = 0;
  const tick = (now: number) => {
    const dt = Math.min(0.032, Math.max(0.001, (now - last) / 1000));
    last = now;
    frame = step(dt) ? requestAnimationFrame(tick) : 0;
  };
  const run = () => {
    if (frame || signal.aborted) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };

  /** Draws the monogram again, stroke by stroke. */
  const drawMark = () => {
    mark.classList.remove('is-drawing');
    mark.getBoundingClientRect();
    mark.classList.add('is-drawing');
  };

  /** Puts everything where it belongs, without moving there. */
  const settle = () => {
    measure();
    aim();
    for (const s of [...Object.values(box), across]) s.at = s.to;
    label();
    youX.at = youX.to;
    youY.at = youY.to;
    makeRoom(0.001);
    draw();
  };

  const hold = (i: number) => {
    if (link === i) return;
    link = i;
    aim();
    run();
  };
  links.forEach((element, i) => {
    const take = () => hold(i);
    const leave = () => link === i && hold(-1);
    element.addEventListener('pointerenter', take, { signal });
    element.addEventListener('focus', take, { signal });
    element.addEventListener('pointerleave', leave, { signal });
    element.addEventListener('blur', leave, { signal });
  });

  titles.forEach((title, i) =>
    title.addEventListener(
      'click',
      () => {
        if (engineer === (i === 1)) return;
        engineer = i === 1;
        // Not a class, which React would drop when it next writes its own
        root.toggleAttribute('data-engineer', engineer);
        titles.forEach((t, n) => t.setAttribute('aria-pressed', String((n === 1) === engineer)));
        morph.to = engineer ? 1 : 0;
        aim();
        drawMark();
        run();
      },
      { signal },
    ),
  );

  const follow = () => {
    if (!pointer) return;
    const at = unpin(root, pointer.clientX, pointer.clientY);
    on = at;
    if (at.x === x.to && at.y === y.to) return;
    x.to = at.x;
    y.to = at.y;
    run();
  };
  root.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'touch') return;
      over = (e.target as Element).closest('[data-named]') ?? root;
      pointer = { clientX: e.clientX, clientY: e.clientY };
      follow();
      run();
    },
    { signal },
  );
  root.addEventListener(
    'pointerleave',
    () => {
      over = pointer = null;
      x.to = IDLE.x;
      y.to = IDLE.y;
      aim();
      run();
    },
    { signal },
  );

  settle();
  drawMark();
  // Again once the words are sure to be in their own typeface
  document.fonts
    .load('600 40px "Plus Jakarta Sans"')
    .then(() => document.fonts.ready)
    .then(() => {
      if (!signal.aborted && link < 0) settle();
    });

  return {
    follow,
    stop: () => {
      stopping.abort();
      cancelAnimationFrame(frame);
    },
  };
}
