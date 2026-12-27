import { useEffect, useRef } from 'react';
import { shouldIgnoreShortcut } from '../utils/keyboard';

/** Calls `onEscape` when Escape is pressed outside text fields. */
export function useEscapeKey(onEscape: () => void, enabled = true) {
  const handlerRef = useRef(onEscape);
  useEffect(() => {
    handlerRef.current = onEscape;
  });

  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Escape' || e.repeat || shouldIgnoreShortcut(e.target)) return;
      handlerRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled]);
}
