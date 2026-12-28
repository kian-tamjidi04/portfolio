import { Suspense, lazy, useSyncExternalStore } from 'react';
import { Fallback } from './Fallback';
import { Loading } from './Loading';

/** Phones, upright tablets and narrow windows. A phone on its side can be wider, but is never as tall. */
const narrow = window.matchMedia('(max-width: 900px), (max-height: 500px) and (pointer: coarse)');

function watch(onChange: () => void) {
  narrow.addEventListener('change', onChange);
  return () => narrow.removeEventListener('change', onChange);
}

// Each is its own download, so that a screen fetches only the model that it shows
const BriefcasePage = lazy(() => import('./BriefcasePage').then((m) => ({ default: m.BriefcasePage })));
const CardHolderPage = lazy(() =>
  import('../card-holder/CardHolderPage').then((m) => ({ default: m.CardHolderPage })),
);

/** The briefcase, or on a narrow screen the card holder. */
export function App() {
  const small = useSyncExternalStore(watch, () => narrow.matches);
  return (
    <Fallback>
      <Suspense fallback={<Loading />}>{small ? <CardHolderPage /> : <BriefcasePage />}</Suspense>
    </Fallback>
  );
}
