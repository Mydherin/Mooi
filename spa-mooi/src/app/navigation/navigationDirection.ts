/** How a screen change reads: deeper into the stack, back out of it, or across sibling sections. */
export type NavigationDirection = 'push' | 'pop' | 'fade';

const depth = (pathname: string): number => pathname.split('/').filter(Boolean).length;

/**
 * Screens nest by path (`/projects` › `/projects/:id` › `…/sessions/:id`), so depth tells a drill-down
 * from a return; sections at the same depth (the tab bar's destinations) are siblings.
 */
export const directionBetween = (from: string, to: string): NavigationDirection => {
  const delta = depth(to) - depth(from);
  return delta > 0 ? 'push' : delta < 0 ? 'pop' : 'fade';
};

let current: NavigationDirection = 'fade';

/** Exposed on the root as `data-nav` for the view-transition styles; read by the fade fallback. */
export const setNavigationDirection = (direction: NavigationDirection): void => {
  current = direction;
  document.documentElement.dataset.nav = direction;
};

export const navigationDirection = (): NavigationDirection => current;
