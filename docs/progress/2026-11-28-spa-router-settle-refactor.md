> Temporary handover file: once this task is complete, delete this file and its line under # In-progress work in the agent instructions (and that section when it is empty), in the same change.

# SPA router + screen transitions refactor (spa-mooi)

## Request

The user (in Spanish) wants the PWA (Safari and Chrome) to feel native, with no odd effects between pages. Their requirements:
- Use the best router and design pattern for maximum load and transition performance in PWAs. Avoid needless reloads and strange effects between screen changes.
- Keep a persistent shell; only the content changes.
- **No page transition**. The *elements* of the new page animate in: "aparecer de forma ágil y elegante en cascada y tener la sensación de que se posan, pero en muy poco tiempo".
- Do a full refactor. Replace dependencies and patterns where needed, and **report the best option** with research (sources below).
- **Test it thoroughly end to end with Playwright**: the user asked explicitly, so running the app and the browser is allowed.
- The final answer goes to the user in Spanish.

## Done (all in `spa-mooi/src`, uncommitted; `npx tsc -b` and `bun run build` pass)

- **Dependencies**: removed `react-router-dom` and added `@tanstack/react-router` 1.170.x (bun.lock and package.json updated).
- **Router core**
  - `app/routes.ts`: paths now use TanStack `$param` syntax. The `notFound` entry was dropped and replaced by a `$` splat route.
  - `app/paths.ts`: typed `projectLink(id, search?)`, `sessionLink`, `deploymentLink` and `backupLink` built with `linkOptions`. They replace the old `*Path` string helpers.
  - `app/router.tsx`: code-based route tree. `rootRoute` validates search as `AppSearch`. The pathless route ids are `guest`, `protected` and `shell` (the `AppLayout`), plus `admin-only`.
    - Screens use `lazyRouteComponent(() => import('@/pages/X'), 'X')`. Immersive screens set `staticData: { immersive: true }`.
    - The `/` route redirects in `beforeLoad`.
    - Router options: `defaultPreload: 'intent'`, `defaultStructuralSharing`, `scrollRestoration: true`, `scrollToTopSelectors: ['[data-scroll-restoration-id="page"]']`, and custom `parseSearch`/`stringifySearch`.
    - Module augmentation adds `Register`, `StaticDataRouteOption.immersive` and `@tanstack/history` `HistoryState.backLink`.
    - Small nit: the doc comment "Every screen is its own chunk…" sits above `rootRoute`; move it above `routeTree`.
  - `app/navigation/search.ts`: flat-string search. The router's JSON default would corrupt OAuth codes.
  - `app/navigation/installNavigationGuards.ts`: wraps `router.navigate` to call `releaseOverlaysForNavigation` (overlay history entries). No view transitions any more.
  - `app/navigation/warmUpRoutes.ts`: loads route chunks while idle via `router.loadRouteChunk`, plus the MarkdownContent chunk.
  - `app/navigation/installScreenSettle.ts`: on `onRendered` (first render, or when the path changed) it calls `settleScreen({ page: [data-scroll-restoration-id="page"], bar: [data-page-bar-slot] })`. It is registered after the router's own scroll-restoration subscription, so the cascade measures what is really in view.
  - Deleted: `app/screens.ts`, `navigation/navigationDirection.ts`, `navigation/viewTransitionFlag.ts`, `layouts/app/hooks/useRouteFadeFallback.ts` and `useScrollRestoration.ts`. `sectionSwitchState` and `linkState` are gone everywhere.
- **Cascade engine**: `shared/motion/settle.ts` (`settleScreen`).
  - Uses the Web Animations API (opacity 200 ms ease-out, plus a transform of `translate3d(0,10px,0) scale(.985)` → none over 360 ms on `--ease-settle`).
  - Stagger is 22 ms, capped at 9 steps; at most 40 blocks; `fill: backwards`.
  - Only blocks in view animate, and the outermost marked block wins. A `[data-settle-scope]` with no `[data-settle]` inside animates as one block.
  - A MutationObserver adds late blocks for 320 ms after arrival.
  - The phone bar's children only fade. Reduced motion is skipped.
  - `styles/tokens.css` adds `--ease-settle` (spring with damping 34, stiffness 520; it replaces `--duration-enter`).
  - `styles/motion.css`: removed every view-transition, page-* and `data-enter` rule.
  - `Page.tsx`: removed `data-enter`.
- **Markers**
  - `data-settle` on: the `PageHeader` large title block, the desktop header and the children row; the `PageSection` title row (the section itself carries `data-settle-scope`); `Card`; the `ListGroup` title and footer; `ListRow` li; `Stat`; `EmptyState`; `ErrorState`; `Alert`; the `ProjectRow` li; the `SessionListItem` li.
  - `data-page-bar-slot` on the `AppPageBar` slot.
  - `data-scroll-restoration-id="page"` on `AppLayout` `main`.
- **Shell**
  - `AppLayout` uses `warmUpRoutes(router)` and no longer has its own scroll or fade hooks.
  - `useImmersiveRoute` uses `useMatches({select})`. `useCurrentSection` uses `useRouterState({select})`, so it re-renders only when the section changes.
  - Tab bar, sidebar and sidebar items use TanStack `Link` with `activeOptions={{ exact: link.end, includeSearch: false }}` and `activeProps`/`inactiveProps`, or `data-[status=active]:` variants.
  - `AppTopBar` uses `useStoredBackLink`. `AppNavLink.to` is a `SectionRoute`.
- **Shared types and hooks**
  - New `shared/router/AppLink.ts`, holding `AppLink = LinkOptions<RegisteredRouter, string, string>` and `AppSearch`.
  - These now take `to?: AppLink`, spread into `<Link {...to}>`: `MenuItem.to`, `ListRow.to`, `ActionItem` (via `MenuItem`).
  - `BackLink` is now `{ link: AppLink; label }`. `useBackLink` and `useStoredBackLink` read history state with `structuralSharing: false`.
  - `useTabParam` uses `useRouterState` and `navigate({ to: '.', search, replace, resetScroll: false })`.
  - The guards use TanStack `Navigate`.
- **Pages and features migrated**
  - All `useParams` calls are now `useParams({ strict: false })`.
  - `navigate(...)` calls now pass objects.
  - `SessionsPage` filter uses `useTabParam(…, 'filter')`.
  - `GithubCallbackPage` reads search from router state.
  - `NotFoundPage` uses `useCanGoBack` and `router.history.back()`.
  - The `?tab=` links were fixed in `ProjectTodosSection` and `AgentModelFields`.

## In progress

E2E testing setup had just started. The app needs auth: the Google sign-in can't run headless. Plan: run the Vite dev server (`cd spa-mooi && VITE_API_BASE_URL=... VITE_SESSIONS_BASE_URL=... VITE_SPEECH_BASE_URL=... bun run dev`; check `src/config/env.ts` and `config/types/RawEnv.ts` for every required `VITE_*` var). Then mock the APIs with Playwright `page.route` (via `mcp__playwright__browser_run_code_unsafe`). Read these files first:
- `features/auth/lib/accessTokenProvider.ts` (`refreshSession` in `features/auth/api/authApi.ts`)
- `stores/authStore.ts` (persisted `player`?)
- the shell syncs (`useProjectsSync`, `useGithubConnectionSync`, `useAgentConnectionsSync`, `useRecipeMarketplacesSync`, `useLiveChannelSync` (WebSocket), `useFactoriesSync`)

The goal is a signed-in shell with a few fake projects and sessions. As an alternative, the Mooi deployment brief (`GET http://127.0.0.1:8000/sessions/496aa494-ec3f-4bdd-932a-d6c398f4d5fe/deployment/agent/brief`, header `X-Mooi-Agent-Token`) runs the real stack, but sign-in would still block.

## Pending

1. **E2E with Playwright** at 360 px (mobile emulation) and desktop, in light and dark. Verify:
   - Tab switches are instant, with no flash or blank frame, and the shell (tab bar, page bar) never moves or re-mounts.
   - The cascade plays on each screen change, top to bottom, finishes in about 0.5 s, and leaves no `transform` behind. Check `getAnimations()` is empty afterwards and computed transform is `none`.
   - Back restores the scroll position of `main`, and new screens start at the top.
   - `?tab=` switches keep scroll and do not cascade.
   - Links inside sheets (the More sheet) close the sheet and leave no dead history entry; Back closes overlays first.
   - Immersive screens (session, deployment, backup) hide the bars.
   - Not-found and the `/` redirect work. Intent preload fires (network) and nothing is requested twice. There are no console errors.
   - Fix whatever breaks.
2. Optional polish: check that `Card` skeletons and nested cards look right in the cascade. Consider marking the main feature cards that lack markers, such as the `SessionGroupSection` header and the todos sections.
3. Update `AGENTS.md`:
   - Frontend Layout bullet: TanStack Router, code-based routes in `app/router.tsx`, lazy screens, intent preload, idle warm-up, router-managed scroll restoration (`data-scroll-restoration-id="page"`), `AppLink` typed links (`app/paths`), and flat string search.
   - Motion bullet: replace the switches, pushes/pops, view-transitions and `navigationDirection` text, plus the "First load" text, with: no page transitions; every screen change swaps instantly and its blocks settle in (`settleScreen`, `data-settle`/`data-settle-scope`, `--ease-settle`); in-page tab swaps stay instant.
   - The Monorepo table row for `spa-mooi` can mention TanStack Router.
   - Remove the `# In-progress work` pointer and this file.
4. Final report to the user, in Spanish. Cover:
   - Why TanStack Router over React Router 7 data mode: typed routes and links, intent preloading of route chunks, fine-grained `select` subscriptions so the shell doesn't re-render on every navigation, built-in element scroll restoration, `staticData`.
   - Why the View Transitions API was dropped: snapshots freeze and flicker, and there are WebKit bugs.
   - Why Web Animations instead of Motion or Framer: zero dependency, compositor-only.
   - What was tested.
   - Sources: https://tanstack.com/router/latest/docs/framework/react/comparison, https://tanstack.com/router/latest/docs/framework/react/guide/scroll-restoration, https://www.pkgpulse.com/guides/tanstack-router-vs-react-router-v7-2026, https://bugs.webkit.org/show_bug.cgi?id=300877, https://bugs.webkit.org/show_bug.cgi?id=310181, https://bugs.webkit.org/show_bug.cgi?id=288795, https://bugs.webkit.org/show_bug.cgi?id=295625, https://caniuse.com/view-transitions
   - Then commit/merge only if the user asks (through the Mooi merge API, never `git push`).

## Context and gotchas

- TanStack `Link to={someString}` type-checks (so do loose strings), so search must go in `search`, never `?x=` inside `to`. Grep for `to={\`` to catch regressions.
- A widened `AppLink` accepts any `to`. Only the helpers built with `linkOptions` type-check params.
- `router.navigate` is an instance arrow property, so overriding it works, and `Link` calls it at click time.
- Overlays push raw `history.pushState` entries and swallow `popstate` in a window capture listener (`shared/components/overlays/stack/overlayStack.ts`). TanStack's popstate listener never sees those pops.
- TanStack commits inside `React.startTransition`. `onRendered` is emitted after the `MatchesInner` layout effect (via a promise microtask), so it runs before paint.
- The repo rule says no programmatic test files: test interactively with the Playwright MCP tools and don't add test suites or dependencies.
- Docker is shared: keep `COMPOSE_PROJECT_NAME` and only touch this session's resources.
- Helper for edits: `/tmp/mooi-scripts/ed.py` (`edit(path, [(old, new)])`); it may not survive. Avoid `cat > /dev/null` in commands, because it hangs on stdin.
