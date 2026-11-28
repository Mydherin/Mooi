import { useLayoutEffect, useRef, type RefObject } from 'react';
import { useLocation } from 'react-router-dom';
import { navigationDirection, type NavigationDirection } from '@/app/navigation/navigationDirection';
import { consumeViewTransition } from '@/app/navigation/viewTransitionFlag';
import { REDUCED_MOTION_QUERY } from '@/shared/hooks/mediaQueries';

/** Where the arriving screen starts, matching the view-transition styles' directions. */
const FROM: Record<Exclude<NavigationDirection, 'fade'>, string> = {
  push: 'translateX(24px)',
  pop: 'translateX(-24px)',
};

/**
 * A drill-down or Back fades the new screen into place in its direction when no view transition
 * animated it (browsers without the API). Sibling sections need nothing here: their blocks rise on
 * their own (`[data-enter]` in motion.css). Driven by the Web Animations API on the existing container, so nothing remounts and
 * only opacity and transform change, which the compositor handles without layout or paint.
 */
export const useRouteFadeFallback = (container: RefObject<HTMLElement | null>): void => {
  const { pathname } = useLocation();
  const first = useRef(true);

  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const element = container.current;
    const direction = navigationDirection();
    if (consumeViewTransition() || direction === 'fade' || !element || window.matchMedia(REDUCED_MOTION_QUERY).matches || typeof element.animate !== 'function') return;
    const animation = element.animate(
      [{ opacity: 0.001, transform: FROM[direction] }, { opacity: 1, transform: 'none' }],
      { duration: 320, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
    );
    return () => animation.cancel();
  }, [container, pathname]);
};
