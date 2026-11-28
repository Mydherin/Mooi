const STORAGE_KEY = 'mooi.keyboard-inset';

type Insets = Record<string, number>;

const read = (): Insets => {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '{}');
    return value && typeof value === 'object' ? (value as Insets) : {};
  } catch {
    return {};
  }
};

let insets: Insets | null = null;

/**
 * The height the on-screen keyboard took last time, per viewport width (one per orientation), on
 * browsers that overlay the keyboard instead of resizing the page (iOS). Knowing it before the keyboard
 * rises lets the shell make room in the very frame a field gets focus.
 */
export const keyboardInsetMemory = {
  get(width: number): number | null {
    insets ??= read();
    return insets[width] ?? null;
  },
  set(width: number, inset: number): void {
    insets ??= read();
    if (insets[width] === inset) return;
    insets[width] = inset;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(insets));
    } catch {
      // Private mode or full storage: the inset is still remembered for this visit.
    }
  },
};
