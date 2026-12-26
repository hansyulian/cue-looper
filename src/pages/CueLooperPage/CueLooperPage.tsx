import { useEffect, useRef, useState } from 'react';
import { matchesBinding, useMidiMessages } from '../../audio/midi';
import { useDeferedCallback } from '../../hooks/useDeferedCallback';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { useMarkerKeys } from '../../hooks/useMarkerKeys';
import { CueLooperPageBackup } from './CueLooperPage.Backup';
import { CueLooperPageMarkers } from './CueLooperPage.Markers';
import { CueLooperPageSong, type CueLooperPageSongHandle } from './CueLooperPage.Song';
import type { CueMarker } from '../../types';
import { CueLooperPageGuide } from './CueLooperPage.Guide';
import { useSongSettingsSync } from '../../contexts/SongSettingsSyncContext';
import { markersFromED, markersToED } from '../../modules/songMapping';

const SAVE_DEFER_MS = 10_000; // 10 seconds defer

type PendingSave = { title: string; markers: CueMarker[] };

export function CueLooperPage() {
  const [songTitle, setSongTitle] = useState<string>();
  const [markers, setMarkers] = useState<CueMarker[]>([]);
  const [activeMarkerId, setActiveMarkerId] = useState<string>();
  const activeMarker = markers.find((m) => m.id === activeMarkerId);
  const songRef = useRef<CueLooperPageSongHandle>(null);
  const hasSong = songTitle !== undefined;
  const markersRef = useRef(markers);
  const { onSongChange, findSong } = useSongSettingsSync();

  // Debounced write of the current song's markers to local storage.
  const deferredSave = useDeferedCallback<PendingSave>(
    ({ title, markers }) => onSongChange({ title, markers: markersToED(markers) }),
    [onSongChange],
    { timeoutMS: SAVE_DEFER_MS, commitOnUnmount: true },
  );
  const { commit: commitSave } = deferredSave;

  // Don't lose the last few seconds of edits when the tab is hidden or closed.
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') commitSave();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', commitSave);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', commitSave);
    };
  }, [commitSave]);

  const changeMarkers = (next: CueMarker[]) => {
    markersRef.current = next;
    setMarkers(next);
    if (songTitle !== undefined) deferredSave.call({ title: songTitle, markers: next });
  };

  const onSongLoaded = (title: string) => {
    commitSave(); // flush edits of the previous song before switching
    const saved = findSong(title);
    const restored = saved ? markersFromED(saved.markers) : [];
    markersRef.current = restored;
    setMarkers(restored);
    setActiveMarkerId(undefined);
    setSongTitle(title);
  };

  const onTriggerMarker = (marker: CueMarker) => {
    setActiveMarkerId(marker.id);
    songRef.current?.playMarker(marker);
  };
  useMarkerKeys(markers, onTriggerMarker, hasSong);
  // Escape drops the active cue (and its loop); play/pause is untouched.
  useEscapeKey(() => {
    setActiveMarkerId(undefined);
    songRef.current?.clearLoop();
  }, hasSong);
  useMidiMessages((message) => {
    const marker = markers.find(
      (m) => m.midiBinding && matchesBinding(m.midiBinding, message),
    );
    if (marker) onTriggerMarker(marker);
  }, hasSong);

  // TODO: wire to JSON backup logic.
  const onImportMarkers = (file: File) => {
    void file;
  };
  const onExportMarkers = () => {};
  const onAddSongMarker = (positionSec: number) => {
    const current = markersRef.current;
    changeMarkers([
      ...current,
      {
        id: crypto.randomUUID(),
        label: `Cue ${current.length + 1}`,
        startSec: Math.round(positionSec * 10) / 10,
      },
    ]);
  };

  return (
    <div className="flex flex-col gap-6">
      <CueLooperPageSong
        ref={songRef}
        songTitle={songTitle}
        markers={markers}
        activeMarker={activeMarker}
        onSongLoaded={onSongLoaded}
        onAddMarker={onAddSongMarker}
      />
      {hasSong && (
        <>
          <CueLooperPageMarkers
            markers={markers}
            activeMarker={activeMarker}
            onChangeMarkers={changeMarkers}
            onSetActiveMarker={onTriggerMarker}
          />
          <CueLooperPageBackup
            onImportMarkers={onImportMarkers}
            onExportMarkers={onExportMarkers}
          />
        </>
      )}
      <CueLooperPageGuide />
    </div>
  );
}
