import type { RouterNavigateOptions, To } from 'react-router-dom';
import { directionBetween, setNavigationDirection } from '@/app/navigation/navigationDirection';
import { trackViewTransitions } from '@/app/navigation/viewTransitionFlag';
import { releaseOverlaysForNavigation } from '@/shared/components/overlays/stack/overlayStack';
import { REDUCED_MOTION_QUERY } from '@/shared/hooks/mediaQueries';

type Navigate = (to: To | number | null, opts?: RouterNavigateOptions) => Promise<void>;

interface NavigableRouter {
  navigate: { (to: number): Promise<void>; (to: To | null, opts?: RouterNavigateOptions): Promise<void> };
  state: { location: { pathname: string } };
  subscribe: (subscriber: (state: { location: { pathname: string } }) => void) => () => void;
}

const supportsViewTransitions = (): boolean => typeof document.startViewTransition === 'function';

const targetPathname = (to: To | null, current: string): string => {
  if (to === null) return current;
  if (typeof to === 'string') return new URL(to, `http://app${current.endsWith('/') ? current : `${current}/`}`).pathname;
  return to.pathname ?? current;
};

/**
 * Every navigation (links, `useNavigate`, redirects) passes through here first:
 * 1. Open overlays give their history entries back, so a link inside a sheet never leaves a dead
 *    entry behind the new page (see `releaseOverlaysForNavigation`); overlays still mounted after
 *    the navigation close.
 * 2. A move to another screen runs inside a view transition, unless the user prefers reduced
 *    motion or the browser lacks the API. Same-screen updates (a tab in the query string) never
 *    animate. Back and Forward replay the transition of the navigation they undo (React Router).
 * 3. Every screen change records its direction (`navigationDirection`) before it renders, so the
 *    transition reads like a native stack: deeper screens push in, shallower ones pop back, and
 *    sibling sections fade through.
 * 4. Animated moves commit with `flushSync`, so React Router starts the view transition at once and
 *    renders the new screen inside it, without an extra render pass before the animation.
 */
export const installNavigationGuards = (router: NavigableRouter): void => {
  const navigate = router.navigate.bind(router) as Navigate;

  const guarded: Navigate = async (to, opts) => {
    const dismissRemaining = await releaseOverlaysForNavigation();
    if (typeof to === 'number') {
      await navigate(to);
    } else {
      const current = router.state.location.pathname;
      const animate = opts?.viewTransition ?? (supportsViewTransitions() && !window.matchMedia(REDUCED_MOTION_QUERY).matches
        && targetPathname(to, current) !== current);
      await navigate(to, { flushSync: animate, ...opts, viewTransition: animate });
    }
    dismissRemaining();
  };
  router.navigate = guarded as NavigableRouter['navigate'];

  trackViewTransitions();

  // Subscribers run in order and this one is registered before `RouterProvider`'s, so the direction
  // is in place before the new screen renders (pushes and pops alike).
  let pathname = router.state.location.pathname;
  router.subscribe((state) => {
    if (state.location.pathname === pathname) return;
    setNavigationDirection(directionBetween(pathname, state.location.pathname));
    pathname = state.location.pathname;
  });
};
