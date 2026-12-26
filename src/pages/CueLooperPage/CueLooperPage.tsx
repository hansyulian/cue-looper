import { useState } from 'react';
import { CueLooperPageBackup } from './CueLooperPage.Backup';
import { CueLooperPageMarkers, type CueMarkerView } from './CueLooperPage.Markers';
import { CueLooperPageSong } from './CueLooperPage.Song';

export function CueLooperPage() {
  const [songTitle, setSongTitle] = useState<string>();
  const [markers, setMarkers] = useState<CueMarkerView[]>([]);
  const [activeMarker, setActiveMarker] = useState<CueMarkerView>();
  const hasSong = songTitle !== undefined;

  const onLoadSong = (file: File) => {
    setSongTitle(file.name);
  };
  // TODO: wire to JSON backup logic.
  const onImportMarkers = (file: File) => {
    void file;
  };
  const onExportMarkers = () => {};

  return (
    <div className="flex flex-col gap-6">
      <CueLooperPageSong
        songTitle={songTitle}
        markers={markers}
        activeMarker={activeMarker}
        onLoadSong={onLoadSong}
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
