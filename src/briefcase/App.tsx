import { Suspense, lazy, useEffect, useSyncExternalStore } from 'react';
import { trackEvent } from '../utils/analytics';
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

/** Notes every link that leads off the site, wherever on either page it is. */
function trackLink(e: MouseEvent) {
  const link = (e.target as Element).closest<HTMLAnchorElement>('a[href^="http"], a[href^="mailto:"]');
  if (!link) return;
  const text = link.getAttribute('aria-label') ?? link.textContent?.trim() ?? '';
  trackEvent('link_click', { link_url: link.href, link_text: text });
}

/** The briefcase, or on a narrow screen the card holder. */
export function App() {
  const small = useSyncExternalStore(watch, () => narrow.matches);
  // As the click goes down the page, so that nothing on the way can stop it being noted
  useEffect(() => {
    document.addEventListener('click', trackLink, true);
    return () => document.removeEventListener('click', trackLink, true);
  }, []);
  return (
    <Fallback>
      <Suspense fallback={<Loading />}>{small ? <CardHolderPage /> : <BriefcasePage />}</Suspense>
    </Fallback>
  );
}
