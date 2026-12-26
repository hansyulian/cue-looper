import type { PropsWithChildren } from 'react';

type AppProvidersProps = PropsWithChildren;

export function AppProviders(props: AppProvidersProps) {
  const { children } = props;
  return children;
}
