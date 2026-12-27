import { useCallback, useMemo, useState, type PropsWithChildren } from 'react';
import { SongDrawerContext, type SongDrawerContextValue } from './SongDrawerContext';

type SongDrawerProviderProps = PropsWithChildren;

/** Open state of the saved-songs drawer, shared by the header button and the drawer. */
export function SongDrawerProvider(props: SongDrawerProviderProps) {
  const { children } = props;
  const [isOpen, setIsOpen] = useState(false);
  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const value = useMemo<SongDrawerContextValue>(
    () => ({ isOpen, open, close }),
    [isOpen, open, close],
  );
  return <SongDrawerContext value={value}>{children}</SongDrawerContext>;
}
