import { createBrowserRouter, Navigate } from 'react-router-dom';
import { installNavigationGuards } from '@/app/navigation/installNavigationGuards';
import { ROUTES } from '@/app/routes';
import { SCREENS } from '@/app/screens';
import { AppLayout } from '@/layouts/app/AppLayout';
import { GuestRoute } from '@/shared/router/GuestRoute';
import { ProtectedRoute } from '@/shared/router/ProtectedRoute';
import { RoleRoute } from '@/shared/router/RoleRoute';
import type { RouteHandle } from '@/shared/types/RouteHandle';

const immersive: RouteHandle = { immersive: true };

/** Rendered while the first screen's chunk loads; the shell is already on screen, so nothing more is needed. */
const Blank = () => null;

/** Each screen is its own chunk (see `SCREENS`): the shell starts with only what it shows and warms up the rest. */
const screen = (load: (typeof SCREENS)[keyof typeof SCREENS]) => ({ lazy: load, HydrateFallback: Blank });

/**
 * Every screen lives behind a session. The application is a workspace, not a site: there is nothing
 * to show a visitor who is not signed in, so the guest tree holds the login screen alone and even
 * the not-found route sits inside the protected tree — an unknown path reached signed out lands on
 * the login screen rather than on a dead end.
 */
export const router = createBrowserRouter([
  {
    element: <GuestRoute />,
    children: [{ path: ROUTES.login, ...screen(SCREENS.login) }],
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: ROUTES.root, element: <Navigate to={ROUTES.projects} replace /> },
          { path: ROUTES.projects, ...screen(SCREENS.projects) },
          { path: ROUTES.project, ...screen(SCREENS.project) },
          { path: ROUTES.session, handle: immersive, ...screen(SCREENS.session) },
          { path: ROUTES.sessions, ...screen(SCREENS.sessions) },
          { path: ROUTES.todos, ...screen(SCREENS.todos) },
          { path: ROUTES.deployments, ...screen(SCREENS.deployments) },
          { path: ROUTES.deployment, handle: immersive, ...screen(SCREENS.deployment) },
          { path: ROUTES.backups, ...screen(SCREENS.backups) },
          { path: ROUTES.backup, handle: immersive, ...screen(SCREENS.backup) },
          { path: ROUTES.account, ...screen(SCREENS.account) },
          { path: ROUTES.githubCallback, ...screen(SCREENS.githubCallback) },
          {
            element: <RoleRoute role="admin" />,
            children: [{ path: ROUTES.admin, ...screen(SCREENS.admin) }],
          },
          { path: ROUTES.notFound, ...screen(SCREENS.notFound) },
        ],
      },
    ],
  },
], { basename: import.meta.env.BASE_URL });

installNavigationGuards(router);
