import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { faCarSide } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Canvas } from '@react-three/fiber';
import { useReducedMotion } from 'framer-motion';
import { NeutralToneMapping } from 'three';
import { trackTileClick } from '../lib/tileAnalytics';
import { trackEvent } from '../utils/analytics';
import { Briefcase } from './Briefcase';
import type { Move, Pick, State } from './Briefcase';
import { Lights } from './Lights';
import { Loading } from './Loading';
import { HUSH, STUNT_GLOOM } from './mood';
import type { Mood } from './mood';
import { folders, name, role } from './pages';
import { Reflections } from './Reflections';
import { SLOTS, isFolder } from './rig';
import type { FolderSection, Slot } from './rig';
import { SideMenu } from './SideMenu';
import { SkillsPanel } from './SkillsPanel';
import { FOV } from './stunt';
import type { Show } from './stunt';
import { Table } from './Table';
import { ToyCar } from './ToyCar';

/** How much darker the room behind the business card is than behind anything else, from 0 to 1. */
const CARD_GLOOM = 0.75;

type Step = Slot | 'open' | 'shut';

export function BriefcasePage() {
  const [state, setState] = useState<State>('shut');
  const [move, setMove] = useState<Move | null>(null);
  // Whether the case is open, which About leaves as it is
  const [caseOpen, setCaseOpen] = useState(false);
  // What to take out once everything in its way has moved: what is out goes back first, and the case opens
  const [target, setTarget] = useState<Slot | null>(null);
  // What was last put back, whose place in the menu takes the focus again
  const [last, setLast] = useState<Slot | null>(null);
  const [hovered, setHovered] = useState<Slot | null>(null);
  const [peeking, setPeeking] = useState(false);
  const [moved, setMoved] = useState(false);
  const caseButton = useRef<HTMLButtonElement>(null);
  const [swatch, setSwatch] = useState(0);
  const [hoveredSwatch, setHoveredSwatch] = useState<number | null>(null);
  const [resets, setResets] = useState(0);
  const [ready, setReady] = useState(false);
  const mood = useRef<Mood>({ dark: 0, lit: 'folder', hush: 0 });
  // The toy car's run over the case. Everything but the view is locked until it is over.
  const [stunt, setStunt] = useState(false);
  const [carReady, setCarReady] = useState(false);
  const show = useRef<Show>({ dim: 0, solid: 1, x: 0, y: 0 });
  const backdrop = useRef<HTMLDivElement>(null);
  const setMood = useCallback((now: Mood) => {
    mood.current = now;
    // The canvas draws a few more frames after the page has gone, when the card holder takes over
    if (!backdrop.current) return;
    backdrop.current.style.opacity = String(Math.max(now.dark, HUSH * now.hush, STUNT_GLOOM * show.current.dim));
    const { dim } = show.current;
    backdrop.current.dataset.dim = dim > 0 ? String(dim > 0.7) : '';
    // Keeps up with the lights, which go lower around the card
    backdrop.current.style.filter = now.lit === 'card' ? `brightness(${1 - CARD_GLOOM * now.dark})` : '';
  }, []);
  const onCarReady = useCallback(() => setCarReady(true), []);
  const reducedMotion = useReducedMotion() ?? false;

  const go = useCallback((to: State, clip: string, leaving: FolderSection | null = null) => {
    setState(to);
    setMove({ clip, leaving });
    setHovered(null);
    setPeeking(false);
  }, []);
  const begin = useCallback(
    (step: Step) => {
      if (step === 'shut' || step === 'open') {
        setLast(null);
        setCaseOpen(step === 'open');
        if (step === 'open') go('open', 'open_case');
        else go('shut', 'close_case');
      } else if (step === 'card') go('card', 'card_show');
      else {
        if (step === 'skills') setSwatch(0);
        go(step, `${step}_open`);
      }
    },
    [go],
  );
  const putBack = useCallback(() => {
    if (state === 'shut' || state === 'open') return;
    setLast(state);
    if (state === 'card') go('open', 'card_hide');
    else go(caseOpen ? 'open' : 'shut', `${state}_return`);
  }, [state, caseOpen, go]);
  /** Takes the next step towards having something out. */
  const head = useCallback(
    (to: Slot) => {
      // Folders swap in one go
      const swapping = isFolder(state) && isFolder(to);
      const arriving = state === 'open' || (state === 'shut' && to === 'about');
      setTarget(swapping || arriving ? null : to);
      if (swapping) go(to, `${to}_open`, state);
      else if (arriving) begin(to);
      else if (state === 'shut') begin('open');
      else putBack();
    },
    [state, go, begin, putBack],
  );
  const done = useCallback(() => {
    setMove(null);
    if (target) head(target);
  }, [target, head]);

  const launch = () => {
    if (stunt || move || state !== 'open') return;
    trackEvent('car_launch');
    setStunt(true);
    setHovered(null);
    // Takes the view to where the whole jump can be seen from
    setResets((n) => n + 1);
  };
  const landed = () => {
    setStunt(false);
    // Goes back to the usual view, unless the visitor has chosen their own
    if (!moved) setResets((n) => n + 1);
  };

  const pick = (what: Pick) => {
    if (move || stunt) return; // clicks are ignored while something is moving
    if (what === state) putBack();
    else if (what !== 'case') head(what);
    else if (state === 'shut') begin('open');
    else if (state === 'open') begin('shut');
    else putBack();
  };
  /** The menu answers at any time. While something is moving, what was chosen comes next. */
  const visit = (slot: Slot) => {
    if (stunt) return;
    if (move) setTarget(slot === state ? null : slot);
    else pick(slot);
  };

  const out = state === 'shut' || state === 'open' || state === 'card' ? null : state;
  // With something out, the only way on is to put it back
  const atCase = state === 'shut' || state === 'open';
  /** Whether what was out is making way for something else. */
  const switching = target !== null;
  const reading = out ?? (last && last !== 'card' && move?.clip === `${last}_return` ? last : null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !atCase) pick('case');
      if (!atCase || e.metaKey || e.ctrlKey || e.altKey || e.repeat || move || stunt) return;
      const key = e.key.toLowerCase();
      if (key === 'r') setResets((n) => n + 1);
      if (key === (caseOpen ? 'c' : 'o')) pick('case');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // A section counts as opened each time it comes out, and the business card as the social links
  useEffect(() => {
    if (state !== 'shut' && state !== 'open') trackTileClick(state === 'card' ? 'social' : state);
  }, [state]);

  // Back to where the keyboard was, once the tag is on the shut case again
  const tagButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (state === 'shut' && !move && last === 'about') tagButton.current?.focus({ preventScroll: true });
  }, [state, move, last]);

  return (
    <div className={`briefcase${out ? ' briefcase-dark' : state === 'card' ? ' briefcase-dark briefcase-card' : ''}`}>
      <div ref={backdrop} className="briefcase-backdrop" />
      <header className="briefcase-name">
        <h1>{name}</h1>
        <p>{role}</p>
      </header>
      <main className="briefcase-stage">
        <Canvas
          frameloop={move || stunt ? 'always' : 'demand'}
          shadows="percentage"
          dpr={[1, 2]}
          camera={{ fov: FOV, near: 0.05, far: 20 }}
          onPointerMissed={() => !atCase && pick('case')}
          gl={{ toneMapping: NeutralToneMapping }}
        >
          <Reflections />
          <Table />
          <Suspense fallback={null}>
            <Briefcase
              state={state}
              move={move}
              reducedMotion={reducedMotion}
              reading={reading}
              hovered={hovered}
              peeking={peeking}
              swatch={swatch}
              hoveredSwatch={hoveredSwatch}
              stunt={stunt}
              resets={resets}
              onMood={setMood}
              onHover={setHovered}
              onPeek={setPeeking}
              onMoved={setMoved}
              onHoverSwatch={setHoveredSwatch}
              onSwatch={setSwatch}
              onPick={pick}
              onDone={done}
            />
            <Lights mood={mood} show={show} />
            <Ready onReady={setReady} />
          </Suspense>
          {/* Only once the case is there, which shouldn't have to wait for it */}
          {ready && !reducedMotion && (
            <ToyCar running={stunt} show={show} onReady={onCarReady} onDone={landed} />
          )}
        </Canvas>
        {!ready && <Loading />}
      </main>
      {ready && (
        <>
          {state === 'shut' && (
            <button
              ref={tagButton}
              type="button"
              className="briefcase-key-button"
              aria-disabled={move !== null}
              onClick={() => pick('about')}
              onFocus={(e) => e.currentTarget.matches(':focus-visible') && setHovered('about')}
              onBlur={() => setHovered(null)}
            >
              Open the {folders.about.tab} tag
            </button>
          )}
          {state === 'skills' && !move && (
            <SkillsPanel at={swatch} onChoose={setSwatch} onHover={setHoveredSwatch} />
          )}
          {!atCase && !move && (
            <button
              type="button"
              className="briefcase-button briefcase-main-button is-return-button"
              aria-keyshortcuts="Escape"
              onClick={() => pick('case')}
            >
              {caseOpen ? 'Return to briefcase' : 'Close tag'} <kbd>Esc</kbd>
            </button>
          )}
          <SideMenu
            slots={SLOTS}
            shown={caseOpen || !atCase || switching}
            locked={stunt}
            // As the case shuts, it fades out where it is. As the tag goes back on the shut case, that is along the top.
            across={!atCase || switching || (!caseOpen && last !== null)}
            // What was chosen stays pulled out while what is in its way goes back
            current={target ?? (atCase ? null : state)}
            opening={move?.clip === 'open_case'}
            focus={state === 'open' && !switching ? last : null}
            onHover={setHovered}
            onVisit={visit}
          />
          {/* Not between putting one thing back and taking out the next */}
          {state === 'open' && !switching && carReady && !reducedMotion && (
            <button
              type="button"
              className={`briefcase-car-button${stunt ? ' is-locked' : ''}`}
              aria-label="Launch the car"
              title="Launch the car"
              aria-disabled={stunt || move !== null}
              onClick={launch}
            >
              <FontAwesomeIcon icon={faCarSide} />
            </button>
          )}
          {atCase && !switching && (
            <div className={`briefcase-buttons${stunt ? ' is-locked' : ''}`} inert={stunt}>
              {moved && (
                <button
                  type="button"
                  className="briefcase-button is-reset-button"
                  aria-keyshortcuts="R"
                  aria-disabled={move !== null}
                  onClick={() => {
                    if (move) return;
                    setResets((n) => n + 1);
                    // This button is about to go, and would take the keyboard's place with it
                    caseButton.current?.focus({ preventScroll: true });
                  }}
                >
                  Reset view <kbd>R</kbd>
                </button>
              )}
              <button
                ref={caseButton}
                type="button"
                className={`briefcase-button${caseOpen ? '' : ' briefcase-main-button is-open-button'}`}
                aria-keyshortcuts={caseOpen ? 'C' : 'O'}
                aria-disabled={move !== null}
                onClick={() => pick('case')}
                onPointerEnter={() => setPeeking(true)}
                onPointerLeave={() => setPeeking(false)}
                onFocus={(e) => e.currentTarget.matches(':focus-visible') && setPeeking(true)}
                onBlur={() => setPeeking(false)}
              >
                {caseOpen ? 'Close' : 'Open'} briefcase <kbd>{caseOpen ? 'C' : 'O'}</kbd>
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** Mounts once the model has loaded. */
function Ready({ onReady }: { onReady: (ready: boolean) => void }) {
  useEffect(() => onReady(true), [onReady]);
  return null;
}
