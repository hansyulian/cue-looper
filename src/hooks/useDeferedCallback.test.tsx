import { act, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  useDeferedCallback,
  type DeferedCallback,
  type DeferedCallbackOptions,
} from './useDeferedCallback';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | undefined;
const holder: { value?: DeferedCallback<string> } = {};
const api = () => holder.value!;

function Probe(props: {
  callback: (value: string) => void;
  options?: DeferedCallbackOptions;
  deps?: unknown[];
}) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const deferred = useDeferedCallback(props.callback, props.deps ?? [], props.options);
  useEffect(() => {
    holder.value = deferred;
  });
  return null;
}

function mount(callback: (value: string) => void, options?: DeferedCallbackOptions) {
  root = createRoot(document.createElement('div'));
  act(() => root!.render(<Probe callback={callback} options={options} />));
}

function rerender(
  callback: (value: string) => void,
  options?: DeferedCallbackOptions,
  deps?: unknown[],
) {
  act(() => root!.render(<Probe callback={callback} options={options} deps={deps} />));
}

function unmount() {
  act(() => root?.unmount());
  root = undefined;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  unmount();
  vi.useRealTimers();
});

describe('useDeferedCallback', () => {
  it('runs the callback after the timeout, not before', () => {
    const fn = vi.fn();
    mount(fn, { timeoutMS: 500 });
    api().call('a');
    vi.advanceTimersByTime(499);
    expect(fn).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalledExactlyOnceWith('a');
  });

  it('defaults to 1000 ms', () => {
    const fn = vi.fn();
    mount(fn);
    api().call('a');
    vi.advanceTimersByTime(999);
    expect(fn).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('restarts the wait on every call and uses the last params', () => {
    const fn = vi.fn();
    mount(fn, { timeoutMS: 500 });
    api().call('a');
    vi.advanceTimersByTime(400);
    api().call('b');
    vi.advanceTimersByTime(400);
    expect(fn).not.toHaveBeenCalled();
    vi.advanceTimersByTime(100);
    expect(fn).toHaveBeenCalledExactlyOnceWith('b');
  });

  it('cancel drops the pending call', () => {
    const fn = vi.fn();
    mount(fn, { timeoutMS: 500 });
    api().call('a');
    api().cancel();
    vi.advanceTimersByTime(1000);
    expect(fn).not.toHaveBeenCalled();
    api().commit();
    expect(fn).not.toHaveBeenCalled();
  });

  it('commit runs the pending call now, once', () => {
    const fn = vi.fn();
    mount(fn, { timeoutMS: 500 });
    api().call('a');
    api().commit();
    expect(fn).toHaveBeenCalledExactlyOnceWith('a');
    vi.advanceTimersByTime(1000);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('commit does nothing when nothing is pending', () => {
    const fn = vi.fn();
    mount(fn);
    api().commit();
    expect(fn).not.toHaveBeenCalled();
  });

  it('can be called again after it ran', () => {
    const fn = vi.fn();
    mount(fn, { timeoutMS: 100 });
    api().call('a');
    vi.advanceTimersByTime(100);
    api().call('b');
    vi.advanceTimersByTime(100);
    expect(fn.mock.calls).toEqual([['a'], ['b']]);
  });

  it('keeps the old callback while deps are unchanged, like useCallback', () => {
    const first = vi.fn();
    const second = vi.fn();
    mount(first, { timeoutMS: 500 });
    api().call('a');
    rerender(second, { timeoutMS: 500 }); // same (empty) deps
    vi.advanceTimersByTime(500);
    expect(first).toHaveBeenCalledWith('a');
    expect(second).not.toHaveBeenCalled();
  });

  it('switches to the new callback when deps change', () => {
    const first = vi.fn();
    const second = vi.fn();
    mount(first, { timeoutMS: 500 });
    api().call('a'); // pending while deps change
    rerender(second, { timeoutMS: 500 }, ['changed']);
    vi.advanceTimersByTime(500);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledExactlyOnceWith('a');
  });

  it('commit uses the callback for the latest deps', () => {
    const first = vi.fn();
    const second = vi.fn();
    mount(first);
    rerender(second, undefined, [1]);
    api().call('a');
    api().commit();
    expect(second).toHaveBeenCalledWith('a');
    expect(first).not.toHaveBeenCalled();
  });

  it('keeps call, cancel and commit identity across renders', () => {
    const fn = vi.fn();
    mount(fn);
    const before = api();
    rerender(vi.fn(), { timeoutMS: 5 }, ['changed']);
    expect(api()).toBe(before);
  });

  it('drops the pending call on unmount by default', () => {
    const fn = vi.fn();
    mount(fn, { timeoutMS: 500 });
    api().call('a');
    unmount();
    vi.advanceTimersByTime(1000);
    expect(fn).not.toHaveBeenCalled();
  });

  it('runs the pending call on unmount with commitOnUnmount', () => {
    const fn = vi.fn();
    mount(fn, { timeoutMS: 500, commitOnUnmount: true });
    api().call('a');
    unmount();
    expect(fn).toHaveBeenCalledExactlyOnceWith('a');
    vi.advanceTimersByTime(1000);
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
