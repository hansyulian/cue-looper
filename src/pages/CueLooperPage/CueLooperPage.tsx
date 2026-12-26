import { useState } from 'react';
import { CueLooperPageBackup } from './CueLooperPage.Backup';
import { CueLooperPageMarkers, type CueMarkerView } from './CueLooperPage.Markers';
import { CueLooperPageSong } from './CueLooperPage.Song';

export function CueLooperPage() {
  const [songTitle, setSongTitle] = useState<string>();
  const [markers, setMarkers] = useState<CueMarkerView[]>([]);
  const [activeMarker, setActiveMarker] = useState<CueMarkerView>();
  const hasSong = songTitle !== undefined;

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
            onSetActiveMarker={setActiveMarker}
          />
          <CueLooperPageBackup
            onImportMarkers={onImportMarkers}
            onExportMarkers={onExportMarkers}
          />
        </>
      )}
    </div>
  );
}
