import { cn } from '@/shared/utils/cn';
import { usePageChromeStore } from '@/stores/pageChromeStore';

interface AppPageBarProps {
  /** Receives the slot each screen's `PageHeader` renders its back link, compact title and actions into. */
  slotRef: (slot: HTMLDivElement | null) => void;
}

/**
 * The phone navigation bar, part of the persistent frame: it never unmounts or moves when the screen
 * changes, only its contents do (instantly) and its material follows the screen's large title, from
 * the canvas at rest to frosted once the title slides under it. It floats over the top of `main`, so
 * the page scrolls beneath its blur. Its view-transition layer keeps it still while a push or pop
 * slides the page under it.
 */
export const AppPageBar = ({ slotRef }: AppPageBarProps) => {
  const compact = usePageChromeStore((state) => state.compact);

  return (
    <div data-page-bar
      className={cn('absolute inset-x-0 top-0 z-header border-b transition-[background-color,border-color] duration-200 [view-transition-name:page-bar]',
        compact ? 'border-line bg-frosted' : 'border-transparent bg-canvas')}>
      <div ref={slotRef} className="flex h-(--bar-height) min-w-0 items-center gap-2 px-gutter" />
    </div>
  );
};
