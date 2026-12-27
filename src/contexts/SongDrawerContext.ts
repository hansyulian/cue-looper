import { createContext, useContext } from 'react';

export type SongDrawerContextValue = {
  isOpen: boolean;
  open: () => void;
  close: () => void;
};

export const SongDrawerContext = createContext<SongDrawerContextValue | undefined>(
  undefined,
);

export function useSongDrawer(): SongDrawerContextValue {
  const value = useContext(SongDrawerContext);
  if (!value) throw new Error('useSongDrawer must be used inside <SongDrawerProvider>');
  return value;
}
