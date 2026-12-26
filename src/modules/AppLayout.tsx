import { IconRepeat } from '@tabler/icons-react';
import type { PropsWithChildren } from 'react';

type AppLayoutProps = PropsWithChildren;

export function AppLayout(props: AppLayoutProps) {
  const { children } = props;
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-slate-800 bg-slate-900">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
          <span className="flex size-8 items-center justify-center rounded-lg bg-brand-blue">
            <IconRepeat size={20} aria-hidden />
          </span>
          <h1 className="text-lg font-semibold tracking-tight">Cue Looper</h1>
          <span className="text-sm text-slate-400">Musician practice buddy</span>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">{children}</main>
      <footer className="border-t border-slate-800 py-3 text-center text-xs text-slate-500">
        Everything stays in your browser. No uploads.
      </footer>
    </div>
  );
}
