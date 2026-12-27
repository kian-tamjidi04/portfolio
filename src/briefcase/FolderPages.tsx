import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { createPortal, useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { Object3D, Vector3 } from 'three';
import data from './animations.json';
import { highlight } from './highlights';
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
  left: ReactNode;
  right: ReactNode;
}

/**
 * Two facing pages, fixed to the inside of a cover and to what is under it in the 3D scene, so they
 * come into view as the cover swings.
 */
export function Spread({ paper, hinge, inside, cover, size, width, open, className, label, ...pages }: SpreadProps) {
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
        <Html calculatePosition={atCorner} zIndexRange={[5, 0]}>
          <section ref={left} tabIndex={-1} aria-label={`${label}: index`} {...shared}>
            {pages.left}
          </section>
        </Html>,
        inside,
      )}
      {createPortal(
        <Html calculatePosition={atCorner} zIndexRange={[5, 0]}>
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

export function Index({ groups, chosen, onChoose }: IndexProps) {
  const flat = groups.every((g) => !g.heading);
  return (
    <div className={`folder-index${flat ? ' folder-flat' : ''}`}>
      {groups.map(({ heading, pages }) => (
        <div key={heading ?? 'all'} className={heading && 'folder-group'}>
          {heading && <h2>{heading}</h2>}
          {pages.map((p) => (
            <button
              key={p.row}
              type="button"
              className="folder-pick"
              aria-pressed={p === chosen}
              onClick={() => onChoose(p)}
            >
              <span>
                {p.row}
                {p === chosen && <PencilCircle />}
              </span>
              {p.when && <span className="folder-when">{p.when}</span>}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

/** A loose pencil ring around its parent, drawn counterclockwise from the top right. */
function PencilCircle() {
  const ref = useRef<SVGSVGElement>(null);
  const [[w, h], setSize] = useState([0, 0]);
  useLayoutEffect(() => {
    const { offsetWidth, offsetHeight } = ref.current!.parentElement!;
    setSize([offsetWidth + 40, offsetHeight + 16]);
  }, []);
  const at = (x: number, y: number) => `${(x * w).toFixed(1)} ${(y * h).toFixed(1)}`;
  return (
    <svg ref={ref} className="folder-circle" width={w} height={h} aria-hidden="true">
      <path
        pathLength={1}
        d={`M${at(0.84, 0.13)} C${at(0.6, -0.05)} ${at(0.05, -0.06)} ${at(0.015, 0.47)}
          C${at(-0.01, 0.98)} ${at(0.32, 1.02)} ${at(0.56, 0.99)}
          C${at(0.88, 0.95)} ${at(1.0, 0.8)} ${at(0.99, 0.48)}
          C${at(0.98, 0.14)} ${at(0.8, 0.02)} ${at(0.64, 0.01)}`}
      />
    </svg>
  );
}

export function Sheet({ page, turned, children }: { page: Page; turned: boolean; children?: ReactNode }) {
  return (
    // A new key replays the fade and the highlighter
    <article key={page.row} className={`folder-sheet${turned ? ' folder-turned' : ''}`}>
      <div className="folder-text">
        <h2>{page.title}</h2>
        {page.place && <p className="folder-place">{page.place}</p>}
        <Points points={page.points} />
        {page.more && (
          <>
            <h3>{page.more.title}</h3>
            <Points points={page.more.points} />
          </>
        )}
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
        {children}
      </div>
    </article>
  );
}

function Points({ points }: { points: string[] }) {
  return (
    <ul>
      {points.map((point) => (
        <li key={point}>
          {highlight(point).map(({ text, pen }, i) =>
            pen ? (
              <mark key={i} className={`folder-ink folder-ink-${pen}`} style={{ '--i': i } as CSSProperties}>
                {text}
              </mark>
            ) : (
              text
            ),
          )}
        </li>
      ))}
    </ul>
  );
}
