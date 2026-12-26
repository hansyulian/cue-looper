export function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

/** Accepts "m:ss", "m:ss.s" or plain seconds ("75.5"). Returns undefined if invalid. */
export function parseTime(text: string): number | undefined {
  const match = text.trim().match(/^(?:(\d+):)?(\d+(?:\.\d+)?)$/);
  if (!match) return undefined;
  const minutes = match[1] ? Number(match[1]) : 0;
  const seconds = Number(match[2]);
  if (match[1] && seconds >= 60) return undefined;
  return minutes * 60 + seconds;
}
