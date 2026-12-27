import { IconMusic, IconRepeat } from '@tabler/icons-react';
import { useSongDrawer } from '../contexts/SongDrawerContext';
import { useSongSettingsSync } from '../contexts/SongSettingsSyncContext';
import type { PropsWithChildren } from 'react';

type AppLayoutProps = PropsWithChildren;

export function AppLayout(props: AppLayoutProps) {
  const { children } = props;
  const drawer = useSongDrawer();
  const { songs } = useSongSettingsSync();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-slate-800 bg-slate-900">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
          <span className="flex size-8 items-center justify-center rounded-lg bg-brand-blue">
            <IconRepeat size={20} aria-hidden />
          </span>
          <h1 className="text-lg font-semibold tracking-tight">Cue Looper</h1>
          <span className="text-sm text-slate-400">Musician practice buddy</span>
          <button
            type="button"
            onClick={drawer.open}
            aria-haspopup="dialog"
            className="ml-auto inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-1.5 text-sm hover:bg-slate-800"
          >
            <IconMusic size={16} aria-hidden />
            Saved songs
            <span className="rounded-full bg-slate-800 px-1.5 text-xs text-slate-300">
              {songs.length}
            </span>
          </button>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">{children}</main>
      <footer className="border-t border-slate-800 py-3 text-center text-xs text-slate-500">
        Everything stays in your browser. No uploads.
      </footer>
    </div>
  );
}
