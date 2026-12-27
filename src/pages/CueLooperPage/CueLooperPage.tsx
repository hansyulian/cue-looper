import { useEffect, useRef, useState } from 'react';
import { matchesBinding, useMidiMessages } from '../../audio/midi';
import { useDeferedCallback } from '../../hooks/useDeferedCallback';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { useMarkerKeys } from '../../hooks/useMarkerKeys';
import { CueLooperPageBackup } from './CueLooperPage.Backup';
import { CueLooperPageMarkers } from './CueLooperPage.Markers';
import { CueLooperPageDrawer, type DrawerLoadMode } from './CueLooperPage.Drawer';
import {
  CueLooperPageSong,
  type CueLooperPageSongHandle,
  type SongLoadSource,
} from './CueLooperPage.Song';
import type { SongED } from '../../modules/EfficientDataEncoder';
import type { CueMarker, SongTempo } from '../../types';
import { CueLooperPageGuide } from './CueLooperPage.Guide';
import { useSongSettingsSync } from '../../contexts/SongSettingsSyncContext';
import {
  markersFromED,
  markersToED,
  tempoFromED,
  tempoToED,
} from '../../modules/songMapping';

const SAVE_DEFER_MS = 10_000; // 10 seconds defer

type PendingSave = { title: string; markers: CueMarker[]; tempo?: SongTempo };

export function CueLooperPage() {
  const [songTitle, setSongTitle] = useState<string>();
  const [markers, setMarkers] = useState<CueMarker[]>([]);
  const [activeMarkerId, setActiveMarkerId] = useState<string>();
  const activeMarker = markers.find((m) => m.id === activeMarkerId);
  const songRef = useRef<CueLooperPageSongHandle>(null);
  const hasSong = songTitle !== undefined;
  const [tempo, setTempo] = useState<SongTempo>();
  const markersRef = useRef(markers);
  const tempoRef = useRef(tempo);
  const titleRef = useRef(songTitle);
  const { songs, onSongChange, onSongDelete, findSong } = useSongSettingsSync();

  // Debounced write of the current song's markers to local storage.
  const deferredSave = useDeferedCallback<PendingSave>(
    ({ title, markers, tempo }) =>
      onSongChange({ title, markers: markersToED(markers), tempo: tempoToED(tempo) }),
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

  const queueSave = () => {
    const title = titleRef.current;
    if (title === undefined) return;
    deferredSave.call({ title, markers: markersRef.current, tempo: tempoRef.current });
  };

  const changeMarkers = (next: CueMarker[]) => {
    markersRef.current = next;
    setMarkers(next);
    queueSave();
  };

  const changeTempo = (next: SongTempo) => {
    tempoRef.current = next;
    setTempo(next);
    queueSave();
  };

  /** Returns true when saved tempo was restored, so the song doesn't need detection. */
  const onSongLoaded = (
    title: string,
    source: SongLoadSource = { kind: 'saved' },
  ): boolean => {
    commitSave(); // flush edits of the previous song before switching
    const saved =
      source.kind === 'copy'
        ? source.from
        : source.kind === 'fresh'
          ? undefined
          : findSong(title);
    const restored = saved ? markersFromED(saved.markers) : [];
    const restoredTempo = tempoFromED(saved?.tempo);
    markersRef.current = restored;
    tempoRef.current = restoredTempo;
    titleRef.current = title;
    setMarkers(restored);
    setTempo(restoredTempo);
    setActiveMarkerId(undefined);
    setSongTitle(title);
    // A copy is a new song, so it has to be saved even before the first edit.
    if (source.kind === 'copy') queueSave();
    return restoredTempo !== undefined;
  };

  const onDrawerLoad = async (entry: SongED, file: File, mode: DrawerLoadMode) => {
    const source: SongLoadSource =
      mode === 'copy' || mode === 'rename'
        ? { kind: 'copy', from: entry }
        : mode === 'fresh'
          ? { kind: 'fresh' }
          : { kind: 'saved' };
    const loaded = await songRef.current?.loadFile(file, source);
    if (loaded && mode === 'rename') {
      // The new entry is written first, so a closed tab can't lose both.
      commitSave();
      onSongDelete(entry.title);
    }
  };

  const onDrawerDelete = (entry: SongED) => {
    if (entry.title === titleRef.current) {
      // The loaded song loses its saved data: drop pending edits and clear the player's
      // markers and tempo. The audio stays, and a later edit saves it as a new entry.
      deferredSave.cancel();
      markersRef.current = [];
      tempoRef.current = undefined;
      setMarkers([]);
      setTempo(undefined);
      setActiveMarkerId(undefined);
    }
    onSongDelete(entry.title);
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
        tempo={tempo}
        onSongLoaded={onSongLoaded}
        onChangeTempo={changeTempo}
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
      <CueLooperPageDrawer
        songs={songs}
        currentTitle={songTitle}
        onLoad={onDrawerLoad}
        onDelete={onDrawerDelete}
      />
    </div>
  );
}
