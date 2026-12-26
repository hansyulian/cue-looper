import { IconMusic, IconPlus, IconRepeat, IconUpload } from '@tabler/icons-react';
import { formatTime } from '../../utils/time';
import type { CueMarkerView } from './CueLooperPage.Markers';

type CueLooperPageSongProps = {
  songTitle?: string;
  markers: CueMarkerView[];
  activeMarker?: CueMarkerView;
  onLoadSong: (file: File) => void;
  onAddMarker: (currentSeekerPosition: number) => void;
};

export function CueLooperPageSong(props: CueLooperPageSongProps) {
  const { songTitle, markers, activeMarker, onLoadSong, onAddMarker } = props;

  const addMarker = () => {};

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-1 items-center gap-3">
          <IconMusic className="text-brand-yellow" aria-hidden />
          <h2 className="text-base font-medium">{songTitle ?? 'No song loaded'}</h2>
        </div>

        <div className="flex flex-wrap gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-brand-blue px-3 py-2 text-sm font-medium hover:brightness-110">
            <IconUpload size={18} aria-hidden />
            Load audio file
            <input
              type="file"
              accept="audio/*"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onLoadSong(file);
                e.target.value = '';
              }}
            />
          </label>
          <button
            type="button"
            onClick={addMarker}
            className="inline-flex items-center gap-2 rounded-lg bg-brand-yellow px-3 py-2 text-sm font-medium text-slate-900 hover:brightness-110"
          >
            <IconPlus size={18} aria-hidden />
            Add marker
          </button>
        </div>
      </div>

      {songTitle !== undefined && (
        <p className="mt-4 flex items-center gap-2 text-sm text-slate-400">
          {activeMarker ? (
            <>
              <IconRepeat size={16} className="text-brand-green" aria-hidden />
              <span className="text-slate-100">{activeMarker.label}</span>
              <span className="font-mono">{formatTime(activeMarker.startSec)}</span>
            </>
          ) : (
            `${markers.length} ${markers.length === 1 ? 'marker' : 'markers'} \u00b7 no cue active`
          )}
        </p>
      )}
    </section>
  );
}
