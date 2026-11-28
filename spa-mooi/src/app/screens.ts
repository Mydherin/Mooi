import type { ReactNode } from 'react';

type ScreenLoader = () => Promise<{ Component: () => ReactNode }>;

/**
 * Every screen is its own chunk, loaded when first needed. In warm-up order: the tab bar's
 * destinations first, then the screens they open, then the rest.
 */
export const SCREENS = {
  projects: async () => ({ Component: (await import('@/pages/ProjectsPage')).ProjectsPage }),
  sessions: async () => ({ Component: (await import('@/pages/SessionsPage')).SessionsPage }),
  todos: async () => ({ Component: (await import('@/pages/TodosPage')).TodosPage }),
  deployments: async () => ({ Component: (await import('@/pages/DeploymentsPage')).DeploymentsPage }),
  project: async () => ({ Component: (await import('@/pages/ProjectPage')).ProjectPage }),
  session: async () => ({ Component: (await import('@/pages/SessionPage')).SessionPage }),
  deployment: async () => ({ Component: (await import('@/pages/ProjectDeploymentPage')).ProjectDeploymentPage }),
  backups: async () => ({ Component: (await import('@/pages/BackupsPage')).BackupsPage }),
  backup: async () => ({ Component: (await import('@/pages/ProjectBackupPage')).ProjectBackupPage }),
  account: async () => ({ Component: (await import('@/pages/AccountPage')).AccountPage }),
  admin: async () => ({ Component: (await import('@/pages/AdminPage')).AdminPage }),
  notFound: async () => ({ Component: (await import('@/pages/NotFoundPage')).NotFoundPage }),
  githubCallback: async () => ({ Component: (await import('@/pages/GithubCallbackPage')).GithubCallbackPage }),
  login: async () => ({ Component: (await import('@/pages/LoginPage')).LoginPage }),
} satisfies Record<string, ScreenLoader>;

/** Chunks a screen renders on arrival behind its own `lazy` (the chat's Markdown renderer). */
const ARRIVAL_CHUNKS: (() => Promise<unknown>)[] = [
  () => import('@/features/sessions/components/chat/MarkdownContent'),
];

const WARM_UP: (() => Promise<unknown>)[] = [
  ...Object.entries(SCREENS).filter(([name]) => name !== 'login' && name !== 'githubCallback').map(([, load]) => load),
  ...ARRIVAL_CHUNKS,
];

const whenIdle = (task: () => void): void => {
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(task, { timeout: 2000 });
  else window.setTimeout(task, 150);
};

let warming = false;

/**
 * Fetches every screen chunk ahead of time, one per idle period once the shell is on screen, so a
 * tap never waits on the network before its transition starts. Skipped on data saver. A failed
 * fetch is left to the navigation that needs it, which retries and reports it.
 */
export const warmUpScreens = (): void => {
  if (warming || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
  warming = true;
  const queue = [...WARM_UP];
  const next = () => {
    const load = queue.shift();
    if (load) void load().catch(() => undefined).finally(() => whenIdle(next));
  };
  whenIdle(next);
};
