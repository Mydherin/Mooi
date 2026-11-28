import type { AnyRouter } from '@tanstack/react-router';
import { releaseOverlaysForNavigation } from '@/shared/components/overlays/stack/overlayStack';

/**
 * Every navigation (links, `useNavigate`, `Navigate`, redirects) passes through `router.navigate`.
 * Open overlays give their history entries back first, so a link inside a sheet never leaves a dead
 * entry behind the new screen (see `releaseOverlaysForNavigation`); overlays still mounted after the
 * navigation close. Screens swap instantly inside the still shell: what moves is the new screen's
 * content, which settles in (`useScreenSettle`).
 */
export const installNavigationGuards = (router: AnyRouter): void => {
  const navigate = router.navigate;
  router.navigate = (async (options) => {
    const dismissRemaining = await releaseOverlaysForNavigation();
    await navigate(options);
    dismissRemaining();
  }) as typeof navigate;
};
