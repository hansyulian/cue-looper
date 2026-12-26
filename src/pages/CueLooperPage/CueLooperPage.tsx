import { useState } from 'react';
import { useAudioPlayer } from '../../hooks/useAudioPlayer';
import { useMediaSession } from '../../hooks/useMediaSession';
import { useSpaceToggle } from '../../hooks/useSpaceToggle';
import { CueLooperPageBackup } from './CueLooperPage.Backup';
import { CueLooperPageMarkers, type CueMarkerView } from './CueLooperPage.Markers';
import { CueLooperPageSong } from './CueLooperPage.Song';

export function CueLooperPage() {
  const [songTitle, setSongTitle] = useState<string>();
  const [markers, setMarkers] = useState<CueMarkerView[]>([]);
  const [activeMarker, setActiveMarker] = useState<CueMarkerView>();
  const player = useAudioPlayer();
  const hasSong = songTitle !== undefined;
  useSpaceToggle(player.togglePlay, hasSong);
  useMediaSession({
    enabled: hasSong,
    title: songTitle,
    isPlaying: player.isPlaying,
    onPlay: player.togglePlay,
    onPause: player.togglePlay,
  });

  const onLoadSong = async (file: File) => {
    if (await player.load(file)) setSongTitle(file.name);
  };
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
        isPlaying={player.isPlaying}
        positionSec={player.positionSec}
        durationSec={player.durationSec}
        isLoading={player.isLoading}
        error={player.error}
        onLoadSong={onLoadSong}
        onTogglePlay={player.togglePlay}
        onSeek={player.seek}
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
