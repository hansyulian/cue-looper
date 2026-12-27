import type { PropsWithChildren } from 'react';
import { SongDrawerProvider } from '../contexts/SongDrawerProvider';
import { SongSettingsSyncProvider } from '../contexts/SongSettingsSyncProvider';

type AppProvidersProps = PropsWithChildren;

export function AppProviders(props: AppProvidersProps) {
  const { children } = props;
  return (
    <SongSettingsSyncProvider>
      <SongDrawerProvider>{children}</SongDrawerProvider>
    </SongSettingsSyncProvider>
  );
}
