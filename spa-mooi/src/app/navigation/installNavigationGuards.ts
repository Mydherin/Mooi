import type { RouterNavigateOptions, To } from 'react-router-dom';
import { directionBetween, isSectionSwitch, setNavigationDirection, type NavigationDirection } from '@/app/navigation/navigationDirection';
import { trackViewTransitions } from '@/app/navigation/viewTransitionFlag';
import { releaseOverlaysForNavigation } from '@/shared/components/overlays/stack/overlayStack';
import { REDUCED_MOTION_QUERY } from '@/shared/hooks/mediaQueries';

type Navigate = (to: To | number | null, opts?: RouterNavigateOptions) => Promise<void>;

interface RouterLocation { pathname: string; state: unknown }

interface NavigableRouter {
  navigate: { (to: number): Promise<void>; (to: To | null, opts?: RouterNavigateOptions): Promise<void> };
  state: { location: RouterLocation };
  subscribe: (subscriber: (state: { location: RouterLocation; historyAction: string }) => void) => () => void;
}

const supportsViewTransitions = (): boolean => typeof document.startViewTransition === 'function';

const targetPathname = (to: To | null, current: string): string => {
  if (to === null) return current;
  if (typeof to === 'string') return new URL(to, `http://app${current.endsWith('/') ? current : `${current}/`}`).pathname;
  return to.pathname ?? current;
};

const directionOf = (from: string, to: string, state: unknown): NavigationDirection =>
  isSectionSwitch(state) ? 'switch' : directionBetween(from, to);

/**
 * Every navigation (links, `useNavigate`, redirects) passes through here first:
 * 1. Open overlays give their history entries back, so a link inside a sheet never leaves a dead
 *    entry behind the new page (see `releaseOverlaysForNavigation`); overlays still mounted after
 *    the navigation close.
 * 2. Only pushes and pops run inside a view transition (unless the user prefers reduced motion or
 *    the browser lacks the API); section switches and same-screen updates commit instantly, like a
 *    native tab bar. Back and Forward replay the transition of the navigation they undo (React Router).
 * 3. Every screen change records its direction (`navigationDirection`) before it renders: a section
 *    link's history state (`sectionSwitchState`) makes reaching its entry, and leaving it with Back,
 *    a switch; otherwise path depth tells a push from a pop.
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
      const target = targetPathname(to, current);
      const animate = opts?.viewTransition ?? (supportsViewTransitions() && !window.matchMedia(REDUCED_MOTION_QUERY).matches
        && target !== current && directionOf(current, target, opts?.state) !== 'switch');
      await navigate(to, { flushSync: animate, ...opts, viewTransition: animate });
    }
    dismissRemaining();
  };
  router.navigate = guarded as NavigableRouter['navigate'];

  trackViewTransitions();

  // Subscribers run in order and this one is registered before `RouterProvider`'s, so the direction
  // is in place before the new screen renders (pushes and pops alike).
  let { pathname, state: entryState } = router.state.location;
  router.subscribe(({ location, historyAction }) => {
    if (location.pathname === pathname) return;
    const leftSwitch = historyAction === 'POP' && isSectionSwitch(entryState);
    setNavigationDirection(leftSwitch ? 'switch' : directionOf(pathname, location.pathname, location.state));
    ({ pathname, state: entryState } = location);
  });
};
