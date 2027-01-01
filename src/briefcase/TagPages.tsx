import { useMemo } from 'react';
import type { Object3D } from 'three';
import { Vector3 } from 'three';
import data from './animations.json';
import { Spread } from './FolderPages';
import { name, subtitle, tag } from './pages';
import portrait from './portrait.webp';

/** Half the size of the tag's flap, around the photo card on it, in metres. */
const FLAP = { x: 0.0415, y: 0.047 };

/** How wide a card is on its artboard, in pixels, so that briefcase.css can use the artboard's own sizes. */
const WIDTH = 386;

interface TagPagesProps {
  scene: Object3D;
  /** False while the tag is opening or closing. */
  open: boolean;
}

/** The two cards inside the luggage tag: a portrait, and a few words about its owner. */
export function TagPages({ scene, open }: TagPagesProps) {
  const { paper, hinge, inside, cover } = useMemo(() => {
    const paper = scene.getObjectByName('about_text_anchor')!;
    const inside = scene.getObjectByName('about_photo_anchor')!;
    inside.updateMatrix();
    const cover = [
      [-FLAP.x, -FLAP.y],
      [-FLAP.x, FLAP.y],
      [FLAP.x, FLAP.y],
      [FLAP.x, -FLAP.y],
    ].map(([x, y]) => new Vector3(x, y, 0).applyMatrix4(inside.matrix));
    return { paper, hinge: inside.parent!, inside, cover };
  }, [scene]);

  return (
    <Spread
      {...{ paper, hinge, inside, cover, open }}
      size={data.about.size_m}
      width={WIDTH}
      className="folder-tag"
      label="About"
      leftLabel="About: portrait"
      left={
        <div className="tag-photo">
          <img src={portrait} alt={`Portrait of ${name}`} />
          <div>
            <h2>{name}</h2>
            <p>{subtitle}</p>
          </div>
        </div>
      }
      right={
        <article className="tag-words">
          <h2>{tag.title}</h2>
          <p>{tag.text}</p>
          <dl>
            {tag.stamps.map(({ picture, label, value }) => (
              <div key={label} className="tag-stamp">
                <dt>
                  <Stamp picture={picture} />
                  <span>{label}</span>
                </dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </article>
      }
    />
  );
}

const PAPER = '#fbf5e6';

const PRINTS = {
  coffee: {
    ground: '#6e3a1c',
    drawing: (
      <g transform="translate(37 24) scale(2)" stroke={PAPER} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 15H28V24A8 8 0 0 1 20 32H14A8 8 0 0 1 6 24Z" fill={PAPER} />
        <path d="M28 18H31A4 4 0 0 1 31 26H28M4 36H30M13 11C11 8 15 7 13 4M21 11C19 8 23 7 21 4" />
      </g>
    ),
  },
  record: {
    ground: '#32689a',
    drawing: (
      <g transform="translate(-11.4 -6.6) scale(1.68)">
        <circle cx="52" cy="42" r="25" fill={PAPER} />
        <path
          d="M52 23A19 19 0 0 1 71 42M52 61A19 19 0 0 1 33 42M52 28.5A13.5 13.5 0 0 1 65.5 42M52 55.5A13.5 13.5 0 0 1 38.5 42"
          stroke="#32689a"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <circle cx="52" cy="42" r="8" fill="#32689a" />
        <circle cx="52" cy="42" r="2" fill={PAPER} />
      </g>
    ),
  },
};

/**
 * A postage stamp, whose perforations are dots of the paper's colour along its edge. Its sides are multiples
 * of the 8 between dots, so that one falls on every corner.
 */
function Stamp({ picture }: { picture: keyof typeof PRINTS }) {
  const { ground, drawing } = PRINTS[picture];
  return (
    <svg aria-hidden="true" width="152" height="184" viewBox="0 0 152 184" fill="none">
      <rect width="152" height="184" fill="#dfcda6" />
      <rect width="152" height="184" stroke={PAPER} strokeWidth="4.5" strokeLinecap="round" strokeDasharray="0 8" />
      <rect x="6" y="6" width="140" height="172" fill={ground} />
      {drawing}
    </svg>
  );
}
