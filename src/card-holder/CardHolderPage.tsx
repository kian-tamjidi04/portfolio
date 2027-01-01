import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { faEnvelope } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Canvas } from '@react-three/fiber';
import { useReducedMotion } from 'framer-motion';
import { NeutralToneMapping } from 'three';
import { Loading } from '../briefcase/Loading';
import { SECTIONS, folders, links, name, role } from '../briefcase/pages';
import type { Section } from '../briefcase/pages';
import { trackTileClick } from '../lib/tileAnalytics';
import { Reflections } from '../briefcase/Reflections';
import { CardHolder } from './CardHolder';
import type { CardHolderHandle } from './CardHolder';
import { CardPage } from './CardPage';
import './card-holder.css';
import { FOV, placePage } from './flight';

/** The card named in the address, such as #about. */
const fromAddress = () => SECTIONS.find((section) => `#${section}` === location.hash) ?? null;

/** Where the page is: opening, open to read, or on its way back. */
type Stage = 'opening' | 'reading' | 'closing';

/** The portfolio on a phone: a card holder to turn over, whose cards become ordinary pages. */
export function CardHolderPage() {
  const [start] = useState(fromAddress);
  const [section, setSection] = useState(start);
  const [stage, setStage] = useState<Stage>('reading');
  const [ready, setReady] = useState(false);
  const holder = useRef<CardHolderHandle>(null);
  const page = useRef<HTMLElement>(null);
  const buttons = useRef<HTMLElement>(null);
  const closing = useRef(false);
  // Whether the page has been open in full since its card came out
  const opened = useRef(!!start);
  const reducedMotion = useReducedMotion() ?? false;

  const open = useCallback((next: Section) => {
    closing.current = false;
    opened.current = false;
    setSection(next);
    setStage(holder.current ? 'opening' : 'reading');
    holder.current?.open(next);
  }, []);

  /** Opens a card that was chosen here, and gives it an address of its own. */
  const visit = (next: Section) => {
    if (section) return;
    history.pushState({ card: true }, '', `#${next}`);
    open(next);
  };

  const land = useCallback(
    (at: 0 | 1) => {
      if (at === 1) {
        opened.current = true;
        if (!closing.current) setStage('reading');
        return;
      }
      setSection(null);
      // The browser's buttons may have asked for another card in the meantime
      const next = fromAddress();
      if (next) open(next);
    },
    [open],
  );

  const putBack = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    setStage('closing');
    if (holder.current) holder.current.close();
    else land(0);
  }, [land]);

  /** Closes the page from its own controls, and takes its address away. */
  const close = useCallback(() => {
    if (closing.current) return;
    if (history.state?.card) history.back();
    else history.replaceState(null, '', location.pathname + location.search);
    putBack();
  }, [putBack]);

  // As a layout effect, so that it never acts on a page that has just gone
  useLayoutEffect(() => {
    const onPop = () => {
      const next = fromAddress();
      if (section && next !== section) putBack();
      else if (!section && next) open(next);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && section && close();
    window.addEventListener('popstate', onPop);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('keydown', onKey);
    };
  }, [section, open, close, putBack]);

  // The buttons for the keyboard show only while one is in use, not when a touch gives them the focus
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const note = (e: Event) => root.current!.toggleAttribute('data-keys', e.type === 'keydown');
    window.addEventListener('keydown', note, true);
    window.addEventListener('pointerdown', note, true);
    return () => {
      window.removeEventListener('keydown', note, true);
      window.removeEventListener('pointerdown', note, true);
    };
  }, []);

  useEffect(() => {
    if (section) trackTileClick(section);
  }, [section]);

  // The browser's title names the open card, and goes back to the page's own without one
  useEffect(() => {
    if (!section) return;
    const { title } = document;
    document.title = `${folders[section].tab} – ${name}`;
    return () => {
      document.title = title;
    };
  }, [section]);

  // The focus goes back to the button of the card that was open
  const last = useRef(section);
  useEffect(() => {
    if (!section && last.current) {
      const button = buttons.current!.querySelector<HTMLElement>(`[data-section=${last.current}]`);
      button!.focus({ preventScroll: true });
    }
    last.current = section;
  }, [section]);

  const fly = useCallback(
    (at: number) => {
      // Opening shows the top of the page, and closing the middle of what was being read
      if (page.current) placePage(page.current, at, opened.current ? 0.5 : 0, reducedMotion);
    },
    [reducedMotion],
  );
  // A new page starts out of sight, before the first frame of its card's journey
  useLayoutEffect(() => {
    if (section && stage === 'opening') fly(0);
  }, [section, stage, fly]);

  const finger = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  const onDown = (e: PointerEvent) => {
    if (!finger.current) finger.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
  };
  const onMove = (e: PointerEvent) => {
    const from = finger.current;
    if (from?.id !== e.pointerId) return;
    const [x, y] = [e.clientX - from.x, e.clientY - from.y];
    if (!from.moved && Math.hypot(x, y) <= 8) return;
    if (from.moved) holder.current?.drag(x, y);
    finger.current = { id: from.id, x: e.clientX, y: e.clientY, moved: true };
  };
  const onUp = (e: PointerEvent) => {
    if (finger.current?.id !== e.pointerId) return;
    finger.current = null;
    holder.current?.drop();
  };

  return (
    <div ref={root} className="card-holder">
      <div className={`card-holder-front${section ? ' is-away' : ''}`} inert={!!section}>
        <header className="card-holder-name">
          <h1>{name}</h1>
          <p>{role}</p>
        </header>
        <div
          className="card-holder-stage"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onPointerLeave={onUp}
        >
          <Canvas
            aria-hidden="true"
            frameloop="demand"
            shadows="percentage"
            dpr={[1, 2]}
            camera={{ fov: FOV, near: 0.02, far: 5, position: [0, 0, 0.6] }}
            gl={{ toneMapping: NeutralToneMapping }}
          >
            <Reflections />
            <hemisphereLight args={['#fff8ea', '#cbb896', 0.6]} />
            <directionalLight
              position={[-0.35, 0.45, 0.5]}
              intensity={2.1}
              color="#fff1dc"
              castShadow
              shadow-mapSize={[1024, 1024]}
              shadow-bias={-0.0004}
              shadow-normalBias={0.0006}
              shadow-radius={4}
              shadow-camera-left={-0.16}
              shadow-camera-right={0.16}
              shadow-camera-top={0.2}
              shadow-camera-bottom={-0.16}
              shadow-camera-near={0.1}
              shadow-camera-far={1.4}
            />
            <Suspense fallback={null}>
              <CardHolder
                ref={holder}
                start={start}
                reducedMotion={reducedMotion}
                onPick={visit}
                onFly={fly}
                onLand={land}
              />
              <Ready onReady={setReady} />
            </Suspense>
          </Canvas>
          {!ready && <Loading />}
        </div>
        {/* The cards themselves are what a finger uses. These are for keyboards and screen readers. */}
        <nav ref={buttons} className="card-holder-buttons" aria-label="Cards">
          {SECTIONS.map((s) => (
            <button
              key={s}
              type="button"
              data-section={s}
              onFocus={() => holder.current?.show(s)}
              onClick={() => visit(s)}
            >
              {folders[s].tab}
            </button>
          ))}
        </nav>
        {ready && <p className="card-holder-hint">Tap a card or swipe to turn</p>}
        <nav className="card-holder-links" aria-label="Contact">
          {['LinkedIn', 'Email', 'GitHub'].map((platform) => {
            const link = links.find((l) => l.platform === platform);
            return (
              link && (
                <a key={platform} href={link.href} target="_blank" rel="noreferrer">
                  {link.icon ? <img src={link.icon} alt="" /> : <FontAwesomeIcon icon={faEnvelope} />}
                  {platform}
                </a>
              )
            );
          })}
        </nav>
      </div>
      {section && (
        <CardPage
          key={section}
          ref={page}
          section={section}
          ready={stage === 'reading'}
          onClose={close}
        />
      )}
    </div>
  );
}

/** Mounts once the model has loaded. */
function Ready({ onReady }: { onReady: (ready: boolean) => void }) {
  useEffect(() => onReady(true), [onReady]);
  return null;
}
