import { useEffect, useRef } from 'react';
import { shouldIgnoreShortcut } from '../utils/keyboard';

/** Calls `onToggle` when Space is pressed anywhere on the page, except while typing. */
export function useSpaceToggle(onToggle: () => void, enabled = true) {
  const handlerRef = useRef(onToggle);
  useEffect(() => {
    handlerRef.current = onToggle;
  });

  useEffect(() => {
    if (!enabled) return;
    const shouldHandle = (e: KeyboardEvent) =>
      e.code === 'Space' &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      !shouldIgnoreShortcut(e.target);

    const onKeyDown = (e: KeyboardEvent) => {
      if (!shouldHandle(e)) return;
      e.preventDefault(); // stop page scroll
      if (!e.repeat) handlerRef.current();
    };
    // Space activates a focused button on keyup; suppress so it doesn't double-fire.
    const onKeyUp = (e: KeyboardEvent) => {
      if (shouldHandle(e)) e.preventDefault();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [enabled]);
}
