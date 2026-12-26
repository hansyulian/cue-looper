import type { PropsWithChildren } from 'react';
import { SongSettingsSyncProvider } from '../contexts/SongSettingsSyncProvider';

type AppProvidersProps = PropsWithChildren;

export function AppProviders(props: AppProvidersProps) {
  const { children } = props;
  return <SongSettingsSyncProvider>{children}</SongSettingsSyncProvider>;
}
