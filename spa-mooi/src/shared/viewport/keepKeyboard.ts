import type { PointerEvent } from 'react';
import { isTextEntry } from '@/shared/utils/isTextEntry';

/**
 * `onPointerDown` for controls that act on the field being typed in (send, stop, a command
 * suggestion): the press never takes focus, so the field keeps it and its keyboard stays up, as in
 * native messaging apps. The click still fires.
 */
export const keepKeyboard = (event: PointerEvent<HTMLElement>): void => {
  if (event.button === 0 && isTextEntry(document.activeElement)) event.preventDefault();
};
