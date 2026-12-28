import { useCallback, useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { createPortal, useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import type { Object3D } from 'three';
import data from './animations.json';
import { CARD, COLOURS, CONTACT, FRAME, GUIDES, MONOGRAM, NAME, TITLES } from './cardDesign';
import { bringToLife } from './cardMotion';
import type { LiveCard } from './cardMotion';
import './contactCard.css';
import { inert } from './inert';
import { atCorner, pin } from './pin';

interface ContactCardProps {
  scene: Object3D;
  /** False while the card is on its way back, when it fades into its print. */
  out: boolean;
}

/** The business card itself, laid over the one in the scene, which is printed to match. */
export function ContactCard({ scene, out }: ContactCardProps) {
  const card = useRef<HTMLElement>(null);
  const live = useRef<LiveCard>(null);
  const invalidate = useThree((three) => three.invalidate);
  // The scene is at rest by now, so it has to be asked for the frame that puts the card in place
  const mount = useCallback(
    (element: HTMLElement | null) => {
      card.current = element;
      if (element) invalidate();
    },
    [invalidate],
  );
  const face = scene.getObjectByName(data.card.anchor)!;
  // Follows the card as it leans
  useFrame(({ camera, size }) => {
    if (!card.current) return;
    pin(card.current, face, data.card.size_m, CARD, camera, size);
    live.current?.follow();
  });

  return createPortal(
    <Html calculatePosition={atCorner} zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
      <section
        ref={mount}
        className={`contact-card-place${out ? '' : ' is-leaving'}`}
        aria-label="Contact Me"
        inert={!out}
        style={{ width: CARD.width, height: CARD.height }}
        {...inert}
      >
        <Card placeRef={card} liveRef={live} />
      </section>
    </Html>,
    face,
  );
}

const TEXT = { fontWeight: 'var(--weight-bold)' };

/** The markup of the artboard. What moves is moved by cardMotion.ts. */
function Card({ placeRef, liveRef }: { placeRef: RefObject<HTMLElement | null>; liveRef: RefObject<LiveCard | null> }) {
  useEffect(() => {
    const card = (liveRef.current = bringToLife(placeRef.current!));
    return () => {
      card.stop();
      liveRef.current = null;
    };
  }, [placeRef, liveRef]);

  const whole = { width: CARD.width, height: CARD.height, viewBox: `0 0 ${CARD.width} ${CARD.height}`, fill: 'none' };
  return (
    <div className="contact-card" style={{ borderRadius: CARD.radius }}>
      {/* The designer's guides */}
      <svg className="cc-layer cc-design" aria-hidden="true" {...whole}>
        <defs>
          <Fade id="cc-across" x2={GUIDES.across.to} stops={GUIDES.across.stops} />
          <Fade id="cc-outer" y2={GUIDES.outer.to} stops={GUIDES.outer.stops} />
          <Fade id="cc-middle" y2={GUIDES.middle.to} stops={GUIDES.middle.stops} />
          <mask id="cc-mask" maskUnits="userSpaceOnUse" x="0" y="0" width={CARD.width} height={CARD.height}>
            <rect width={CARD.width} height={CARD.height} fill="#fff" />
            <rect className="cc-cut" fill="#000" />
          </mask>
        </defs>
        <g mask="url(#cc-mask)" opacity={GUIDES.opacity} strokeWidth={GUIDES.weight}>
          {GUIDES.across.at.map((y) => (
            <path key={y} stroke="url(#cc-across)" d={`M0 ${y}H${GUIDES.across.to}`} />
          ))}
          {GUIDES.outer.at.map((x) => (
            <path key={x} stroke="url(#cc-outer)" d={`M${x} 0V${GUIDES.outer.to}`} />
          ))}
          {GUIDES.middle.at.map((x) => (
            <path key={x} stroke="url(#cc-middle)" d={`M${x} 0V${GUIDES.middle.to}`} />
          ))}
        </g>
      </svg>

      {/* The engineer's flexbox */}
      <svg className="cc-layer cc-engineer" aria-hidden="true" {...whole}>
        <defs>
          <pattern id="cc-hatch" width="20" height="20" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="20" stroke={COLOURS.blue} strokeWidth="7" />
          </pattern>
        </defs>
        <rect className="cc-gap" y="60" height="191" fill="url(#cc-hatch)" opacity=".5" />
        <g stroke={COLOURS.blue} strokeWidth="4" strokeDasharray="11 8">
          <rect className="cc-outline" y="44" height="223" />
          <rect x="757" y="44" width="223" height="223" />
        </g>
        <rect x="346" y="107" width="312" height="97" rx="10" fill={COLOURS.light} />
        <text x="502" y="165" textAnchor="middle" fontSize="29" fontWeight="600" fill={COLOURS.blue}>
          space-between
        </text>
      </svg>

      {/* Not a heading, as the page has the name for one already */}
      <p
        className="cc-name"
        data-named
        style={{ ...TEXT, left: NAME.left, top: NAME.top, fontSize: NAME.size, lineHeight: `${NAME.line}px` }}
      >
        {NAME.text}
      </p>

      <svg
        className="cc-mark"
        data-named
        role="img"
        aria-label="KT monogram"
        width={MONOGRAM.width}
        height={MONOGRAM.width}
        viewBox="-4.5 -4.5 137 137"
        style={{ left: MONOGRAM.left, top: MONOGRAM.top }}
      >
        {/* In the order that they are drawn */}
        {['M0 0V128', 'M0 0H128', 'M64 0V128', 'M0 64L64 0', 'M0 64L64 128'].map((d) => (
          <path key={d} pathLength="100" d={d} />
        ))}
      </svg>

      <div
        className="cc-titles"
        role="group"
        aria-label="View as designer or engineer"
        style={{ left: TITLES.left, top: TITLES.top, gap: TITLES.gap }}
      >
        {TITLES.text.map((title, i) => (
          <button
            key={title}
            type="button"
            className="cc-title"
            data-named
            aria-pressed={i === 0}
            style={{ ...TEXT, fontSize: TITLES.size, lineHeight: `${TITLES.line}px` }}
          >
            {title}
          </button>
        ))}
      </div>

      <nav className="cc-links" aria-label="Contact" style={{ left: CONTACT.left, top: CONTACT.top }}>
        {CONTACT.links.map(({ text, nudge, href }) => (
          <a
            key={text}
            className="cc-link"
            data-named
            href={href}
            target="_blank"
            rel="noreferrer"
            style={{ ...TEXT, fontSize: CONTACT.size, lineHeight: `${CONTACT.line}px`, translate: `${nudge}px 0` }}
          >
            {text}
          </a>
        ))}
      </nav>

      {/* The selection box, whose halves become chevrons */}
      <svg className="cc-layer cc-over" aria-hidden="true" {...whole}>
        <g className="cc-frame" strokeWidth={FRAME.weight}>
          <path className="cc-frame-left" />
          <path className="cc-frame-right" />
        </g>
        <g className="cc-handles" fill={COLOURS.dark} stroke={COLOURS.blue} strokeWidth={FRAME.handle.weight}>
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} width={FRAME.handle.size} height={FRAME.handle.size} />
          ))}
        </g>
      </svg>

      <div className="cc-cursor" aria-hidden="true">
        <svg className="cc-arrow" width="48" height="48" viewBox="0 0 48 48">
          <path d="M3 3L14 40L22 25L38 20Z" />
        </svg>
        <svg className="cc-caret" width="80" height="80" viewBox="-40 -40 80 80">
          <path d="M-9 -28Q0 -28 0 -21V21Q0 28 -9 28M9 -28Q0 -28 0 -21M9 28Q0 28 0 21" />
        </svg>
      </div>
      <span className="cc-you" aria-hidden="true">
        You
      </span>
    </div>
  );
}

function Fade({ id, x2 = 0, y2 = 0, stops }: { id: string; x2?: number; y2?: number; stops: number[][] }) {
  return (
    <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={x2} y2={y2}>
      {stops.map(([at, opacity]) => (
        <stop key={at} offset={at} stopColor={COLOURS.blue} stopOpacity={opacity} />
      ))}
    </linearGradient>
  );
}
