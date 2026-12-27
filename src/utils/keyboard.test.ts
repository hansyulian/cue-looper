import { afterEach, describe, expect, it } from 'vitest';
import { isModalOpen, isTextEntry, shouldIgnoreShortcut } from './keyboard';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('isTextEntry', () => {
  it('is true for text fields, textareas and selects', () => {
    const input = document.createElement('input');
    expect(isTextEntry(input)).toBe(true);
    expect(isTextEntry(document.createElement('textarea'))).toBe(true);
    expect(isTextEntry(document.createElement('select'))).toBe(true);
  });
  it('is false for range inputs, buttons and non-elements', () => {
    const range = document.createElement('input');
    range.type = 'range';
    expect(isTextEntry(range)).toBe(false);
    expect(isTextEntry(document.createElement('button'))).toBe(false);
    expect(isTextEntry(null)).toBe(false);
  });
});

describe('modal guard', () => {
  it('detects an open dialog but not a closed one', () => {
    const dialog = document.createElement('dialog');
    document.body.append(dialog);
    expect(isModalOpen()).toBe(false);
    dialog.setAttribute('open', '');
    expect(isModalOpen()).toBe(true);
  });

  it('ignores shortcuts for any target while a dialog is open', () => {
    const button = document.createElement('button');
    document.body.append(button);
    expect(shouldIgnoreShortcut(button)).toBe(false);
    const dialog = document.createElement('dialog');
    dialog.setAttribute('open', '');
    document.body.append(dialog);
    expect(shouldIgnoreShortcut(button)).toBe(true);
  });

  it('still ignores shortcuts while typing with no dialog open', () => {
    expect(shouldIgnoreShortcut(document.createElement('input'))).toBe(true);
  });
});
