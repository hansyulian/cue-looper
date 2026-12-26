import { IconDownload, IconUpload } from '@tabler/icons-react';

type CueLooperPageBackupProps = {
  onImportMarkers: (file: File) => void;
  onExportMarkers: () => void;
};

export function CueLooperPageBackup(props: CueLooperPageBackupProps) {
  const { onImportMarkers, onExportMarkers } = props;

  return (
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900 p-4">
      <div>
        <h2 className="font-medium">Backup</h2>
        <p className="text-sm text-slate-400">
          Export this song's markers to JSON, or import a backup to merge the newest
          edits.
        </p>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onExportMarkers}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm hover:bg-slate-800"
        >
          <IconDownload size={18} aria-hidden />
          Export
        </button>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm hover:bg-slate-800">
          <IconUpload size={18} aria-hidden />
          Import
          <input
            type="file"
            accept="application/json"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImportMarkers(file);
              e.target.value = '';
            }}
          />
        </label>
      </div>
    </section>
  );
}
