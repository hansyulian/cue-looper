/** True when the event target is a field where typing text should win over shortcuts. */
export function isTextEntry(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) {
    return true;
  }
  if (target instanceof HTMLInputElement) {
    // Range/checkbox/file inputs don't type text, so shortcuts can still fire there.
    return !['range', 'checkbox', 'radio', 'button', 'file'].includes(target.type);
  }
  return false;
}

/** Keys that can't be bound to a cue: Space is play/pause, modifiers can't stand alone. */
export const RESERVED_CODES = new Set([
  'Space',
  'Escape',
  'Tab',
  'Enter',
  'Backspace',
  'Delete',
  'ShiftLeft',
  'ShiftRight',
  'ControlLeft',
  'ControlRight',
  'AltLeft',
  'AltRight',
  'MetaLeft',
  'MetaRight',
  'CapsLock',
  'ContextMenu',
]);

export function keyLabel(code?: string): string | undefined {
  if (!code) return undefined;
  return code
    .replace(/^Key/, '')
    .replace(/^Digit/, '')
    .replace(/^Numpad/, 'Num ')
    .replace(/^Arrow/, '');
}
