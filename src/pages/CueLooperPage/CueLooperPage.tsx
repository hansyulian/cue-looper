import { useRef, useState } from 'react';
import { matchesBinding, useMidiMessages } from '../../audio/midi';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { useMarkerKeys } from '../../hooks/useMarkerKeys';
import { CueLooperPageBackup } from './CueLooperPage.Backup';
import { CueLooperPageMarkers } from './CueLooperPage.Markers';
import { CueLooperPageSong, type CueLooperPageSongHandle } from './CueLooperPage.Song';
import type { CueMarker } from '../../types';
import { CueLooperPageGuide } from './CueLooperPage.Guide';

export function CueLooperPage() {
  const [songTitle, setSongTitle] = useState<string>();
  const [markers, setMarkers] = useState<CueMarker[]>([]);
  const [activeMarkerId, setActiveMarkerId] = useState<string>();
  const activeMarker = markers.find((m) => m.id === activeMarkerId);
  const songRef = useRef<CueLooperPageSongHandle>(null);
  const hasSong = songTitle !== undefined;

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
    setMarkers((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        label: `Cue ${prev.length + 1}`,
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
        onSongLoaded={setSongTitle}
        onAddMarker={onAddSongMarker}
      />
      {hasSong && (
        <>
          <CueLooperPageMarkers
            markers={markers}
            activeMarker={activeMarker}
            onChangeMarkers={setMarkers}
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
