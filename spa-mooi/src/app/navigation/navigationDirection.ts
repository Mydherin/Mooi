/**
 * How a screen change reads: deeper into the stack, back out of it, or a switch between sections.
 * Pushes and pops slide; switches are instant, like a native tab bar: the frame stays still and only
 * the content changes.
 */
export type NavigationDirection = 'push' | 'pop' | 'switch';

/**
 * History state of a link to a top-level section (tab bar, More sheet, sidebar): reaching that entry,
 * or leaving it with Back, is a section switch whatever the paths' depths.
 */
export const sectionSwitchState = { sectionSwitch: true } as const;

export const isSectionSwitch = (state: unknown): boolean =>
  typeof state === 'object' && state !== null && (state as { sectionSwitch?: unknown }).sectionSwitch === true;

const depth = (pathname: string): number => pathname.split('/').filter(Boolean).length;

/**
 * Screens nest by path (`/projects` › `/projects/:id` › `…/sessions/:id`), so depth tells a drill-down
 * from a return; screens at the same depth are siblings, and moving between them is a switch.
 */
export const directionBetween = (from: string, to: string): NavigationDirection => {
  const delta = depth(to) - depth(from);
  return delta > 0 ? 'push' : delta < 0 ? 'pop' : 'switch';
};

let current: NavigationDirection = 'switch';

/** Exposed on the root as `data-nav` for the view-transition styles; read by the fade fallback. */
export const setNavigationDirection = (direction: NavigationDirection): void => {
  current = direction;
  document.documentElement.dataset.nav = direction;
};

export const navigationDirection = (): NavigationDirection => current;
