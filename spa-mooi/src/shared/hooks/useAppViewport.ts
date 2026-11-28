import { useEffect } from 'react';
import { TOUCH_QUERY } from '@/shared/hooks/mediaQueries';
import { isTextEntry } from '@/shared/utils/isTextEntry';
import { keyboardInsetMemory } from '@/shared/utils/keyboardInsetMemory';

/** A smaller loss of height is browser chrome or an accessory bar (hardware keyboard), not a keyboard. */
const MIN_KEYBOARD = 120;
/** How long the keyboard may take to rise or fall before the viewport is trusted again. */
const SETTLE_MS = 900;

/**
 * Keeps the app shell glued to the visible viewport, the way a native app sits above its keyboard, in a
 * single layout change per keyboard move.
 *
 * iOS never resizes the layout viewport for the on-screen keyboard: it pans the page to reveal the field
 * and reports the new visual viewport only once the keyboard has risen. Following those reports moves
 * the shell twice (the pan, then the fix-up), which reads as the screen being redrawn from the top.
 * Instead the shell makes room in the very frame the field gets focus, from the keyboard height
 * remembered per orientation, so the field is already visible and iOS has nothing to pan; it gives the
 * room back in the frame the field loses focus, so the keyboard slides away over content already in
 * place. The visual viewport then only confirms (or corrects) the guess.
 *
 * Writes `--app-height` (the shell's height) and `--app-offset` (where it starts if the browser pans
 * anyway), and `data-keyboard` while a touch device shows (or is raising) its keyboard, for the
 * `keyboard:` variant.
 */
export const useAppViewport = (): void => {
  useEffect(() => {
    const root = document.documentElement;
    const viewport = window.visualViewport;
    const touch = window.matchMedia(TOUCH_QUERY);
    /** The keyboard-less height for the current width. */
    let base = 0;
    let width = 0;
    /** A field got focus and its keyboard is still rising. */
    let risingUntil = 0;
    /** The keyboard height reserved when the field got focus (0 when none is remembered). */
    let reserved = 0;
    /** The field lost focus and its keyboard is still sliding away. */
    let fallingUntil = 0;
    let applied = { height: -1, offset: -1, keyboard: false };
    let revealed: Element | null = null;
    let frame = 0;
    let timer = 0;

    const apply = () => {
      const now = performance.now();
      const visible = Math.round(viewport?.height ?? window.innerHeight);
      const visibleWidth = Math.round(viewport?.width ?? window.innerWidth);
      const active = document.activeElement;
      const entry = touch.matches && isTextEntry(active);

      if (visibleWidth !== width) {
        // A new orientation: iOS keeps the full height in the layout viewport even with the keyboard up.
        width = visibleWidth;
        base = entry ? Math.max(visible, window.innerHeight) : visible;
        fallingUntil = 0;
      }

      let height = visible;
      let keyboard = false;
      if (!entry) {
        if (now < fallingUntil && visible < base) height = base;
        else {
          base = visible;
          fallingUntil = 0;
        }
      } else {
        base = Math.max(base, visible);
        const inset = base - visible;
        const rising = now < risingUntil;
        if (inset >= MIN_KEYBOARD) {
          keyboard = true;
          // Remembered from the visual viewport alone: `innerHeight` follows the keyboard on some iOS
          // versions, and a keyboard never remembered lets iOS pan the shell on every focus.
          keyboardInsetMemory.set(width, inset);
        } else if (rising) keyboard = true;
        // While the keyboard rises the shell only shrinks: a partial report (the keyboard before its
        // suggestion or accessory bar) never gives back the room already made, which would drop the
        // content and lift it again. A reservation larger than the real keyboard is released once it
        // has settled.
        if (rising && reserved) height = Math.min(visible, base - reserved);
      }

      const offset = Math.max(0, Math.round(viewport?.offsetTop ?? 0));
      if (height !== applied.height) root.style.setProperty('--app-height', `${height}px`);
      if (offset !== applied.offset) root.style.setProperty('--app-offset', `${offset}px`);
      if (keyboard !== applied.keyboard) root.toggleAttribute('data-keyboard', keyboard);
      const shrank = height < applied.height;
      applied = { height, offset, keyboard };

      // The shell shrank under the field being typed in, or focus moved to another field: bring it into
      // view inside its own scroller (page, sheet or dialog), never by scrolling the page itself.
      if (entry && active && (shrank || active !== revealed)) active.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      revealed = entry ? active : null;

      // A guess that is never confirmed (hardware keyboard, no keyboard at all) is dropped when it expires.
      window.clearTimeout(timer);
      const until = Math.max(risingUntil, fallingUntil);
      if (until > now) timer = window.setTimeout(apply, until - now);
    };

    const schedule = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(apply);
    };

    // Focus changes apply synchronously: the layout is final before the browser decides whether to pan.
    const onFocusIn = (event: FocusEvent) => {
      if (!touch.matches || !isTextEntry(event.target as Element)) return;
      if (!applied.keyboard) {
        risingUntil = performance.now() + SETTLE_MS;
        reserved = keyboardInsetMemory.get(width) ?? 0;
      }
      fallingUntil = 0;
      window.cancelAnimationFrame(frame);
      apply();
    };
    const onFocusOut = (event: FocusEvent) => {
      if (!touch.matches || !isTextEntry(event.target as Element)) return;
      // Moving to another field keeps the keyboard: its own focus-in takes over.
      if (isTextEntry(event.relatedTarget as Element | null)) return;
      if (applied.keyboard) fallingUntil = performance.now() + SETTLE_MS;
      risingUntil = 0;
      window.cancelAnimationFrame(frame);
      apply();
    };

    apply();
    viewport?.addEventListener('resize', schedule);
    viewport?.addEventListener('scroll', schedule);
    window.addEventListener('resize', schedule);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);

    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      viewport?.removeEventListener('resize', schedule);
      viewport?.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, []);
};
