import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { createPortal, useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { Object3D, Vector3 } from 'three';
import data from './animations.json';
import { highlight } from './highlights';
import { inert } from './inert';
import { folders } from './pages';
import type { Page, Section } from './pages';
import { SkillsFan, SkillsSheet } from './SkillsFan';

/** A page is this many pixels wide, and shaped like the paper in the model. */
const WIDTH = 800;
const [pageWidth, pageHeight] = data.pages.size_m;
const HEIGHT = Math.round((WIDTH * pageHeight) / pageWidth);

interface FolderPagesProps {
  section: Section;
  scene: Object3D;
  /** False while the folder is on its way out or back. */
  open: boolean;
}

/**
 * The folder's two pages, fixed to the inside of its cover and to its paper in the 3D scene, so
 * they come into view as the cover swings.
 */
export function FolderPages({ section, scene, open }: FolderPagesProps) {
  const [{ at, turned }, setChoice] = useState({ at: 0, turned: false });
  const choose = (next: number) => next !== at && setChoice({ at: next, turned: true });
  const left = useRef<HTMLElement>(null);
  const right = useRef<HTMLElement>(null);

  const { paper, pivot, inside } = useMemo(() => {
    const paper = scene.getObjectByName(`${section}_page_anchor`)!;
    const pivot = scene.getObjectByName(`${section}_cover_pivot`)!;
    // Mirrors the paper's place on to the cover, facing the paper while the folder is shut
    const inside = new Object3D();
    inside.position.set(paper.position.x - pivot.position.x, 0.0006, paper.position.z);
    inside.rotation.set(Math.PI / 2, Math.PI, 0);
    return { paper, pivot, inside };
  }, [scene, section]);

  useLayoutEffect(() => {
    pivot.add(inside);
    return () => void pivot.remove(inside);
  }, [pivot, inside]);

  // Reading starts at the index
  useEffect(() => {
    if (open) left.current?.focus({ preventScroll: true });
  }, [open]);

  // The pages are drawn over the scene, so what the cover still hides has to be cut away
  useFrame(({ camera }) => {
    if (!left.current || !right.current) return;
    inside.updateWorldMatrix(true, false);
    paper.updateWorldMatrix(true, false);
    left.current.style.visibility =
      inside.worldToLocal(eye.copy(camera.position)).z > 0 ? 'visible' : 'hidden';
    paper.worldToLocal(eye.copy(camera.position));
    // The cover's corners, dropped on to the paper as seen from the camera
    const [width, height] = [-2 * pivot.position.x, 2 * paper.position.z];
    const corners = [
      [0, 0],
      [0, height],
      [width, height],
      [width, 0],
    ].map(([x, z]) => {
      paper.worldToLocal(pivot.localToWorld(corner.set(x, 0, z)));
      corner.lerpVectors(eye, corner, eye.z / (eye.z - corner.z));
      return `${(corner.x / pageWidth + 0.5) * 100}% ${(0.5 - corner.y / pageHeight) * 100}%`;
    });
    // The whole page, less the cover's outline
    right.current.style.clipPath = `polygon(evenodd, ${AROUND}, ${corners.join()}, ${corners[0]})`;
    // Until the cover starts to turn, there is nothing to see or to reach by keyboard
    right.current.style.visibility = pivot.quaternion.w < 0.9999 ? 'visible' : 'hidden';
  });

  const { tab, groups } = folders[section];
  const pages = groups.flatMap((g) => g.pages);
  const className = `folder folder-${section}${open ? ' folder-open' : ''}`;
  const size = { width: WIDTH, height: HEIGHT };

  return (
    <>
      {createPortal(
        <Paper>
          <section
            ref={left}
            tabIndex={-1}
            className={className}
            aria-label={`${tab}: index`}
            style={size}
            {...inert}
          >
            {section === 'skills' ? (
              <SkillsFan at={at} onChoose={choose} />
            ) : (
              <Index section={section} chosen={pages[at]} onChoose={(page) => choose(pages.indexOf(page))} />
            )}
          </section>
        </Paper>,
        inside,
      )}
      {createPortal(
        <Paper>
          <section
            ref={right}
            className={className}
            aria-label={tab}
            aria-live="polite"
            style={size}
            {...inert}
          >
            {section === 'skills' ? (
              <SkillsSheet at={at} turned={turned} />
            ) : (
              <Sheet page={pages[at]} turned={turned} />
            )}
          </section>
        </Paper>,
        paper,
      )}
    </>
  );
}

const eye = new Vector3();
const corner = new Vector3();
/** An outline well outside the page, so that the cover's always falls within it. */
const AROUND = '-400% -400%, 500% -400%, 500% 500%, -400% 500%, -400% -400%';

function Paper({ children }: { children: ReactNode }) {
  return (
    <Html transform distanceFactor={(400 * pageWidth) / WIDTH} zIndexRange={[5, 0]}>
      {children}
    </Html>
  );
}

interface IndexProps {
  section: Section;
  chosen: Page;
  onChoose: (page: Page) => void;
}

function Index({ section, chosen, onChoose }: IndexProps) {
  const { groups } = folders[section];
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

function Sheet({ page, turned }: { page: Page; turned: boolean }) {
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
