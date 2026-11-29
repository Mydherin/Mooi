import { REDUCED_MOTION_QUERY } from '@/shared/hooks/mediaQueries';

/**
 * Screen arrival choreography. The shell never moves and screens swap instantly; the new screen's
 * blocks settle in instead: top to bottom, a short stagger, a few pixels of travel and a spring
 * that lands with a hint of overshoot, all over in about a third of a second.
 *
 * Blocks opt in with `data-settle` (shared components mark theirs: page header, section headers,
 * cards, list rows, stats, empty and error states); the phone bar's contents only fade. A `data-settle-scope` (a page section) with no marked block inside settles as one, so
 * feature content arrives with its section. Only what is in view animates, nested blocks ride with
 * their outermost one, and everything runs on the compositor (transform and opacity, Web Animations
 * with `backwards` fill), so nothing is left on the elements once it ends.
 */

const STAGGER = 22;
const MAX_STEPS = 9;
const MOVE_DURATION = 360;
const FADE_DURATION = 200;
const MAX_BLOCKS = 40;
/** Blocks that mount right after arrival (a list filled from a store) join the cascade. */
const LATE_WINDOW = 320;

const SELECTOR = '[data-settle], [data-settle-scope]';

const EASE_FALLBACK = 'cubic-bezier(0.16, 1, 0.3, 1)';
let springEase: string | null = null;
const spring = (): string => {
  if (springEase === null) {
    const token = getComputedStyle(document.documentElement).getPropertyValue('--ease-settle').trim();
    springEase = token && CSS.supports('transition-timing-function', token) ? token : EASE_FALLBACK;
  }
  return springEase;
};

const MOVE: Keyframe[] = [{ transform: 'translate3d(0, 10px, 0) scale(0.985)' }, { transform: 'none' }];
const FADE: Keyframe[] = [{ opacity: 0 }, { opacity: 1 }];

const running = new Set<Animation>();

const cancelRunning = (): void => {
  running.forEach((animation) => animation.cancel());
  running.clear();
};

const track = (animation: Animation): void => {
  running.add(animation);
  animation.addEventListener('finish', () => running.delete(animation), { once: true });
};

/** Marked blocks, plus scopes that hold none, outermost first; nested blocks ride with their ancestor. */
const blocksIn = (root: ParentNode): HTMLElement[] => {
  const blocks: HTMLElement[] = [];
  for (const element of root.querySelectorAll<HTMLElement>(SELECTOR)) {
    if (blocks.length >= MAX_BLOCKS) break;
    if (element.hasAttribute('data-settle-scope') && element.querySelector('[data-settle]')) continue;
    if (blocks.some((block) => block.contains(element))) continue;
    blocks.push(element);
  }
  return blocks;
};

const inView = (element: HTMLElement, bottom: number): boolean => {
  const rect = element.getBoundingClientRect();
  return rect.height > 0 && rect.top < bottom && rect.bottom > 0;
};

const fade = (element: Element, delay = 0): void => {
  track(element.animate(FADE, { duration: FADE_DURATION, delay, easing: 'ease-out', fill: 'backwards' }));
};

const settle = (element: HTMLElement, step: number): void => {
  const delay = Math.min(step, MAX_STEPS) * STAGGER;
  fade(element, delay);
  track(element.animate(MOVE, { duration: MOVE_DURATION, delay, easing: spring(), fill: 'backwards' }));
};

/** A block that mounted inside one already settling rides with it instead of animating twice. */
const insideSeen = (element: HTMLElement, seen: WeakSet<HTMLElement>): boolean => {
  for (let parent = element.parentElement?.closest<HTMLElement>(SELECTOR); parent; parent = parent.parentElement?.closest<HTMLElement>(SELECTOR)) {
    if (seen.has(parent)) return true;
  }
  return false;
};

const reducedMotion = (): boolean => window.matchMedia(REDUCED_MOTION_QUERY).matches;

let stopLate: (() => void) | null = null;

interface ScreenRegions {
  /** The page scroller the screen renders into. */
  page: HTMLElement | null;
  /** The phone bar's slot the screen's header fills (back, compact title, actions). */
  bar: HTMLElement | null;
}

/**
 * Settles the blocks of a screen that just rendered, before its first paint and once its scroll
 * position is restored. Calling it again cancels a cascade still in flight.
 */
export const settleScreen = ({ page, bar }: ScreenRegions): void => {
  cancelRunning();
  stopLate?.();
  if (!page || reducedMotion() || typeof HTMLElement.prototype.animate !== 'function') return;

  // A hidden child (the compact title before the large one scrolls away) stays hidden: a running
  // fade would override its opacity and flash it.
  if (bar) for (const child of bar.children) if (getComputedStyle(child).opacity !== '0') fade(child);

  const bottom = window.innerHeight;
  const seen = new WeakSet<HTMLElement>();
  let step = 0;
  const arrive = (blocks: HTMLElement[]) => {
    for (const block of blocks) {
      if (seen.has(block) || insideSeen(block, seen)) continue;
      seen.add(block);
      if (!inView(block, bottom)) continue;
      settle(block, step);
      step += 1;
    }
  };
  arrive(blocksIn(page));

  // Mutation records are delivered before the next paint, so a late block never shows unsettled.
  const observer = new MutationObserver(() => arrive(blocksIn(page)));
  observer.observe(page, { childList: true, subtree: true });
  const timer = window.setTimeout(() => stopLate?.(), LATE_WINDOW);
  stopLate = () => {
    observer.disconnect();
    window.clearTimeout(timer);
    stopLate = null;
  };
};
