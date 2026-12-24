import { Suspense, lazy, useSyncExternalStore } from 'react';

/** Phones, held either way up. On its side, a phone is as wide as a small tablet but never as tall. */
const phone = window.matchMedia('(max-width: 600px), (max-height: 500px) and (pointer: coarse)');

function watch(onChange: () => void) {
  phone.addEventListener('change', onChange);
  return () => phone.removeEventListener('change', onChange);
}

// Each is its own download, so that a screen fetches only the model that it shows
const BriefcasePage = lazy(() => import('./BriefcasePage').then((m) => ({ default: m.BriefcasePage })));
const CardHolderPage = lazy(() =>
  import('../card-holder/CardHolderPage').then((m) => ({ default: m.CardHolderPage })),
);

/** The briefcase, or on a phone the card holder. */
export function App() {
  const small = useSyncExternalStore(watch, () => phone.matches);
  return <Suspense fallback={null}>{small ? <CardHolderPage /> : <BriefcasePage />}</Suspense>;
}
