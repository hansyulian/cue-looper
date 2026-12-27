import { useEffect, useRef } from 'react';
import { shouldIgnoreShortcut } from '../utils/keyboard';

type Bindable = { keyBinding?: string };

/** Calls `onTrigger` with the marker whose bound key was pressed (ignored while typing). */
export function useMarkerKeys<T extends Bindable>(
  markers: T[],
  onTrigger: (marker: T) => void,
  enabled = true,
) {
  const markersRef = useRef(markers);
  const triggerRef = useRef(onTrigger);
  useEffect(() => {
    markersRef.current = markers;
    triggerRef.current = onTrigger;
  });

  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.repeat ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        shouldIgnoreShortcut(e.target)
      )
        return;
      const marker = markersRef.current.find((m) => m.keyBinding === e.code);
      if (!marker) return;
      e.preventDefault();
      triggerRef.current(marker);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled]);
}
