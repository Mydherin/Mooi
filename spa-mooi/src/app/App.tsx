import { RouterProvider } from 'react-router-dom';
import { router } from '@/app/router';
import { useAuthStorageSync } from '@/features/auth/hooks/useAuthStorageSync';
import { Toaster } from '@/shared/components/feedback/toast/Toaster';
import { useAppViewport } from '@/shared/hooks/useAppViewport';
import { useApplyTheme } from '@/shared/hooks/useApplyTheme';
import { useNativeTouchGuards } from '@/shared/hooks/useNativeTouchGuards';

export const App = () => {
  useApplyTheme();
  useAppViewport();
  useNativeTouchGuards();
  useAuthStorageSync();

  return (
    <>
      {/* Screen changes commit synchronously: inside a view transition the page stays frozen until the
          new screen renders, so a time-sliced render, or one held back while something suspends, only
          delays the animation. */}
      <RouterProvider router={router} useTransitions={false} />
      <Toaster />
    </>
  );
};
