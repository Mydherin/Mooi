/** Set when a screen change runs inside a view transition, so the fade fallback does not animate it twice. */
let pending = false;

/**
 * Marks every view transition the router starts (pushes and the Back/Forward replays alike) at the
 * source: the call that starts it, made before the new screen renders.
 */
export const trackViewTransitions = (): void => {
  if (typeof document.startViewTransition !== 'function') return;
  const start = document.startViewTransition.bind(document);
  document.startViewTransition = ((...args: Parameters<typeof start>) => {
    pending = true;
    return start(...args);
  }) as typeof document.startViewTransition;
};

export const consumeViewTransition = (): boolean => {
  const was = pending;
  pending = false;
  return was;
};
