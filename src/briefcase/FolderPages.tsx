import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { createPortal, useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { Object3D, Vector3 } from 'three';
import data from './animations.json';
import { GradeMark } from './GradeMark';
import { inert } from './inert';
import { folders } from './pages';
import { atCorner, pin } from './pin';
import { useChoice } from './useChoice';
import type { Folder, Page } from './pages';
import type { FolderSection } from './rig';

interface FolderPagesProps {
  section: FolderSection;
  scene: Object3D;
  /** False while the folder is on its way out or back. */
  open: boolean;
}

/** An open folder's index and the page that it is turned to. */
export function FolderPages({ section, scene, open }: FolderPagesProps) {
  const { at, turned, choose } = useChoice();
  const { paper, hinge, inside, cover } = useMemo(() => {
    const paper = scene.getObjectByName(`${section}_page_anchor`)!;
    const hinge = scene.getObjectByName(`${section}_cover_pivot`)!;
    // Mirrors the paper's place on to the cover, facing the paper while the folder is shut
    const inside = new Object3D();
    inside.position.set(paper.position.x - hinge.position.x, 0.0006, paper.position.z);
    inside.rotation.set(Math.PI / 2, Math.PI, 0);
    const [width, height] = [-2 * hinge.position.x, 2 * paper.position.z];
    const cover = [
      [0, 0],
      [0, height],
      [width, height],
      [width, 0],
    ].map(([x, z]) => new Vector3(x, 0, z));
    return { paper, hinge, inside, cover };
  }, [scene, section]);

  useLayoutEffect(() => {
    hinge.add(inside);
    return () => void hinge.remove(inside);
  }, [hinge, inside]);

  const { tab, groups } = folders[section];
  const pages = groups.flatMap((g) => g.pages);
  return (
    <Spread
      {...{ paper, hinge, inside, cover, open }}
      size={data.pages.size_m}
      width={800}
      className={`folder-${section}`}
      label={tab}
      leftLabel={`${tab}: index`}
      left={<Index groups={groups} chosen={pages[at]} onChoose={(page) => choose(pages.indexOf(page))} />}
      right={<Sheet page={pages[at]} turned={turned} />}
    />
  );
}

interface SpreadProps {
  /** Where the right page goes. */
  paper: Object3D;
  /** The cover's hinge, where the left page goes on its inside, and its corners around the hinge. */
  hinge: Object3D;
  inside: Object3D;
  cover: Vector3[];
  /** A page's width and height in metres, and how many pixels wide it is laid out. */
  size: number[];
  width: number;
  open: boolean;
  className: string;
  label: string;
  leftLabel: string;
  left: ReactNode;
  right: ReactNode;
}

/**
 * Two facing pages, fixed to the inside of a cover and to what is under it in the 3D scene, so they
 * come into view as the cover swings.
 */
export function Spread({ paper, hinge, inside, cover, size, width, open, className, label, leftLabel, ...pages }: SpreadProps) {
  const left = useRef<HTMLElement>(null);
  const right = useRef<HTMLElement>(null);
  const invalidate = useThree((three) => three.invalidate);
  const [pageWidth, pageHeight] = size;
  const height = Math.round((width * pageHeight) / pageWidth);

  // Reading starts at the left
  useEffect(() => {
    if (!open) return;
    left.current?.focus({ preventScroll: true });
    invalidate(); // the scene now rests, so it is asked for one more frame to put the pages in place
  }, [open, invalidate]);

  // The pages are drawn over the scene, so what the cover still hides has to be cut away
  useFrame(({ camera, size: canvas }) => {
    if (!left.current || !right.current) return;
    pin(left.current, inside, size, { width, height }, camera, canvas);
    pin(right.current, paper, size, { width, height }, camera, canvas);
    left.current.style.visibility =
      inside.worldToLocal(eye.copy(camera.position)).z > 0 ? 'visible' : 'hidden';
    paper.worldToLocal(eye.copy(camera.position));
    // The cover's corners, dropped on to the paper as seen from the camera
    const corners = cover.map((at) => {
      paper.worldToLocal(hinge.localToWorld(corner.copy(at)));
      corner.lerpVectors(eye, corner, eye.z / (eye.z - corner.z));
      return `${(corner.x / pageWidth + 0.5) * 100}% ${(0.5 - corner.y / pageHeight) * 100}%`;
    });
    // The whole page, less the cover's outline
    right.current.style.clipPath = `polygon(evenodd, ${AROUND}, ${corners.join()}, ${corners[0]})`;
    // Until the cover starts to turn, there is nothing to see or to reach by keyboard
    right.current.style.visibility = hinge.quaternion.w < 0.9999 ? 'visible' : 'hidden';
  });

  const shared = {
    className: `folder ${className}${open ? ' folder-open' : ''}`,
    style: { width, height },
    ...inert,
  };

  return (
    <>
      {createPortal(
        <Html calculatePosition={atCorner} zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
          <section ref={left} tabIndex={-1} aria-label={leftLabel} {...shared}>
            {pages.left}
          </section>
        </Html>,
        inside,
      )}
      {createPortal(
        <Html calculatePosition={atCorner} zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
          <section ref={right} aria-label={label} aria-live="polite" {...shared}>
            {pages.right}
          </section>
        </Html>,
        paper,
      )}
    </>
  );
}

const eye = new Vector3();
const corner = new Vector3();
/** An outline well outside the page, so that the cover's always falls within it. */
const AROUND = '-400% -400%, 500% -400%, 500% 500%, -400% 500%, -400% -400%';

interface IndexProps {
  groups: Folder['groups'];
  chosen: Page;
  onChoose: (page: Page) => void;
}

function Index({ groups, chosen, onChoose }: IndexProps) {
  const flat = groups.every((g) => !g.heading);
  return (
    <div className={`folder-index${flat ? ' folder-flat' : ''}`}>
      {groups.map(({ heading, pages }) => (
        <div key={heading ?? 'all'} className={heading && 'folder-group'}>
          {heading && (
            <h2>
              <span className="folder-ink">{heading}</span>
            </h2>
          )}
          {pages.map((p) => (
            <button
              key={p.row}
              type="button"
              className="folder-pick"
              aria-pressed={p === chosen}
              onClick={() => onChoose(p)}
            >
              <span className="folder-row" data-text={p.row}>
                <span className="folder-ink">{p.row}</span>
              </span>
              {p.when && (
                <span className="folder-when" data-text={p.when}>
                  <span className="folder-ink">{p.when}</span>
                </span>
              )}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

function Sheet({ page, turned }: { page: Page; turned: boolean }) {
  return (
    // A new key replays the fade, and goes back to the top
    <article key={page.row} className={`folder-sheet${turned ? ' folder-turned' : ''}`}>
      <div className="folder-text">
        {page.grade ? (
          <div className="folder-marked">
            <h2>{page.title}</h2>
            <GradeMark grade={page.grade} />
          </div>
        ) : (
          <h2>{page.title}</h2>
        )}
        {page.place && <p className="folder-place">{page.place}</p>}
        <Points points={page.points} />
        {page.more && (
          <>
            <h3>{page.more.title}</h3>
            <Points points={page.more.points} />
          </>
        )}
        {page.print && <Print {...page.print} title={page.title} />}
        {(page.foot || page.links) && (
          <div className="folder-foot">
            {page.foot && <p>{page.foot}</p>}
            {page.links?.map((link) => (
              <a key={link.href} href={link.href} target="_blank" rel="noreferrer">
                {link.label}
              </a>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}

/** A picture held to the page by a paperclip, from the artboards "Certifications v2". */
function Print({ src, href, title }: { src: string; href: string; title: string }) {
  return (
    <div className="folder-print">
      <a href={href} target="_blank" rel="noreferrer">
        <img src={src} alt={`View certificate: ${title}`} />
        <svg aria-hidden="true" width="30" height="78" viewBox="0 0 30 78">
          <path d="M8 22V60a7 7 0 0 0 14 0V14a10 10 0 0 0-20 0v44" transform="translate(3 2)" />
        </svg>
      </a>
    </div>
  );
}

function Points({ points }: { points: string[] }) {
  return (
    <ul>
      {points.map((point) => (
        <li key={point}>{point}</li>
      ))}
    </ul>
  );
}
