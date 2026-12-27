import { useMemo } from 'react';
import type { Object3D } from 'three';
import { Vector3 } from 'three';
import data from './animations.json';
import { Index, Sheet, Spread } from './FolderPages';
import { name, subtitle, tagPages } from './pages';
import portrait from './portrait.webp';
import { useChoice } from './useChoice';

/** Half the size of the tag's flap, around the photo card on it, in metres. */
const FLAP = { x: 0.0415, y: 0.047 };

interface TagPagesProps {
  scene: Object3D;
  /** False while the tag is on its way out or back. */
  open: boolean;
  onContact: () => void;
}

/** The two cards inside the luggage tag: a photo over an index, and the page that it is turned to. */
export function TagPages({ scene, open, onContact }: TagPagesProps) {
  const { at, turned, choose } = useChoice();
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
      left={
        <div className="tag-photo">
          <img src={portrait} alt={`Portrait of ${name}`} />
          <h2>{name}</h2>
          <p>{subtitle}</p>
          <Index
            groups={[{ pages: tagPages }]}
            chosen={tagPages[at]}
            onChoose={(page) => choose(tagPages.indexOf(page))}
          />
        </div>
      }
      right={
        <Sheet page={tagPages[at]} turned={turned}>
          <div className="folder-foot">
            <button type="button" onClick={onContact}>
              If found, please contact me
            </button>
          </div>
        </Sheet>
      }
    />
  );
}
