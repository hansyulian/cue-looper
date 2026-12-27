import { useRef, useState } from 'react';
import { IconSearch, IconTrash, IconUpload, IconX } from '@tabler/icons-react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Modal } from '../../components/Modal';
import { useSongDrawer } from '../../contexts/SongDrawerContext';
import type { SongED } from '../../modules/EfficientDataEncoder';
import { describeSong, listSongs } from '../../modules/songList';

/** What to do with a saved song's settings when its file is picked. */
export type DrawerLoadMode =
  /** Same file name as the saved title: just load it with its saved settings. */
  | 'saved'
  /** Different name: save the settings as a new song under the file's name. */
  | 'copy'
  /** Different name: rename the saved song to the file's name. */
  | 'rename'
  /** Different name: load the file as a new song, without the saved settings. */
  | 'fresh';

type CueLooperPageDrawerProps = {
  songs: SongED[];
  /** Title of the song loaded in the player, if any. */
  currentTitle?: string;
  onLoad: (entry: SongED, file: File, mode: DrawerLoadMode) => void;
  onDelete: (entry: SongED) => void;
};

const choiceButton =
  'flex w-full flex-col items-start gap-0.5 rounded-lg border border-slate-700 px-3 py-2 text-left hover:bg-slate-800';

export function CueLooperPageDrawer(props: CueLooperPageDrawerProps) {
  const { songs, currentTitle, onLoad, onDelete } = props;
  const drawer = useSongDrawer();
  const [query, setQuery] = useState('');
  const [mismatch, setMismatch] = useState<{ entry: SongED; file: File }>();
  const [deleting, setDeleting] = useState<SongED>();
  const pickingRef = useRef<SongED>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const visible = listSongs(songs, query);

  const pickFileFor = (entry: SongED) => {
    pickingRef.current = entry;
    fileInputRef.current?.click();
  };

  const onFilePicked = (file: File) => {
    const entry = pickingRef.current;
    pickingRef.current = null;
    if (!entry) return;
    if (file.name === entry.title) {
      drawer.close();
      onLoad(entry, file, 'saved');
    } else {
      setMismatch({ entry, file });
    }
  };

  const resolveMismatch = (mode: Exclude<DrawerLoadMode, 'saved'>) => {
    if (!mismatch) return;
    const { entry, file } = mismatch;
    setMismatch(undefined);
    drawer.close();
    onLoad(entry, file, mode);
  };

  const nameTaken = mismatch ? songs.some((s) => s.title === mismatch.file.name) : false;

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFilePicked(file);
          e.target.value = '';
        }}
      />

      <Modal
        open={drawer.isOpen}
        onClose={drawer.close}
        label="Saved songs"
        className="m-0 ml-auto h-dvh max-h-none w-full max-w-md border-l border-slate-800"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between gap-3 border-b border-slate-800 p-4">
            <div>
              <h2 className="font-medium">Saved songs</h2>
              <p className="text-xs text-slate-400">
                {songs.length} {songs.length === 1 ? 'song' : 'songs'} in this browser
              </p>
            </div>
            <button
              type="button"
              onClick={drawer.close}
              aria-label="Close saved songs"
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              <IconX size={18} />
            </button>
          </div>

          <div className="border-b border-slate-800 p-4">
            <label className="relative block">
              <IconSearch
                size={16}
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-500"
                aria-hidden
              />
              <input
                type="search"
                data-autofocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter songs"
                aria-label="Filter songs"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 pr-3 pl-9 text-sm focus:border-brand-blue focus:outline-none"
              />
            </label>
          </div>

          {visible.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-400">
              {songs.length === 0
                ? 'No saved songs yet. Load a song and add markers, and it will appear here.'
                : `No songs match "${query.trim()}".`}
            </p>
          ) : (
            <ul className="flex-1 divide-y divide-slate-800 overflow-y-auto">
              {visible.map((song) => (
                <li key={song.title} className="flex items-center gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium" title={song.title}>
                      {song.title}
                    </p>
                    <p className="text-xs text-slate-400">
                      {describeSong(song)}
                      {song.title === currentTitle && (
                        <span className="ml-2 rounded bg-brand-green/20 px-1.5 py-0.5 text-brand-green">
                          Loaded
                        </span>
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => pickFileFor(song)}
                    title="Choose the audio file for this song"
                    aria-label={`Load ${song.title}`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-brand-blue px-2.5 py-1.5 text-sm font-medium hover:brightness-110"
                  >
                    <IconUpload size={16} aria-hidden />
                    Load
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleting(song)}
                    aria-label={`Delete ${song.title}`}
                    className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-brand-red"
                  >
                    <IconTrash size={18} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Modal>

      <Modal
        open={mismatch !== undefined}
        onClose={() => setMismatch(undefined)}
        label="File name does not match"
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-slate-700"
      >
        {mismatch && (
          <div className="flex flex-col gap-4 p-5">
            <div>
              <h2 className="text-base font-semibold">That file has a different name</h2>
              <p className="mt-1 text-sm text-slate-300">
                You picked <strong className="break-all">{mismatch.file.name}</strong> for
                the saved song{' '}
                <strong className="break-all">{mismatch.entry.title}</strong>. What should
                happen to the saved settings?
              </p>
            </div>
            {nameTaken && (
              <p className="rounded-lg border border-brand-yellow/40 bg-brand-yellow/10 p-2 text-xs text-brand-yellow">
                A saved song named "{mismatch.file.name}" already exists. Copy and Rename
                replace it. Ignore loads the file without those settings, and your next
                edit replaces them.
              </p>
            )}
            <div className="flex flex-col gap-2">
              <button
                type="button"
                data-autofocus
                className={choiceButton}
                onClick={() => resolveMismatch('copy')}
              >
                <span className="text-sm font-medium">
                  Set up as a new song and copy the settings
                </span>
                <span className="text-xs text-slate-400">
                  Saves "{mismatch.file.name}" with these markers and tempo. "
                  {mismatch.entry.title}" stays as it is.
                </span>
              </button>
              <button
                type="button"
                className={choiceButton}
                onClick={() => resolveMismatch('rename')}
              >
                <span className="text-sm font-medium">Rename the saved settings</span>
                <span className="text-xs text-slate-400">
                  "{mismatch.entry.title}" becomes "{mismatch.file.name}" and is loaded.
                </span>
              </button>
              <button
                type="button"
                className={choiceButton}
                onClick={() => resolveMismatch('fresh')}
              >
                <span className="text-sm font-medium">
                  Ignore the settings and set up as new
                </span>
                <span className="text-xs text-slate-400">
                  Loads the file with no markers, and the tempo is detected again. "
                  {mismatch.entry.title}" stays as it is.
                </span>
              </button>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setMismatch(undefined)}
                className="rounded-lg border border-slate-700 px-3 py-2 text-sm hover:bg-slate-800"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={deleting !== undefined}
        title="Delete saved song?"
        danger
        confirmLabel="Delete"
        message={
          deleting && (
            <>
              <p>
                <strong className="break-all">{deleting.title}</strong> (
                {describeSong(deleting)}) will be removed from this browser. This can't be
                undone.
              </p>
              {deleting.title === currentTitle && (
                <p className="mt-2 text-brand-yellow">
                  It is loaded now: its markers and tempo will be cleared from the player.
                  The audio stays loaded.
                </p>
              )}
            </>
          )
        }
        onCancel={() => setDeleting(undefined)}
        onConfirm={() => {
          if (deleting) onDelete(deleting);
          setDeleting(undefined);
        }}
      />
    </>
  );
}
