import { useMemo } from 'react';
import type { Object3D } from 'three';
import { Vector3 } from 'three';
import data from './animations.json';
import { Spread } from './FolderPages';
import { aboutMe, name, subtitle } from './pages';
import portrait from './portrait.webp';

/** Half the size of the tag's flap, around the photo card on it, in metres. */
const FLAP = { x: 0.0415, y: 0.047 };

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
      width={500}
      className="folder-tag"
      label="About"
      leftLabel="About: portrait"
      left={
        <div className="tag-photo">
          <img src={portrait} alt={`Portrait of ${name}`} />
          <h2>{name}</h2>
          <p>{subtitle}</p>
        </div>
      }
      right={
        <article className="tag-words">
          <h2>{aboutMe.title}</h2>
          {aboutMe.bio.map((line) => (
            <p key={line}>{line}</p>
          ))}
          <dl>
            {aboutMe.favourites.map(({ label, value }) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </article>
      }
    />
  );
}
