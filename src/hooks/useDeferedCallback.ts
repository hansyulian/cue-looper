import { useCallback, useEffect, useMemo, useRef, type DependencyList } from 'react';

export type DeferedCallbackOptions = {
  /** Quiet time after the last `call` before the callback runs. Default 1000. */
  timeoutMS?: number;
  /** Run a still-pending callback when the component unmounts, instead of dropping it. */
  commitOnUnmount?: boolean;
};

export type DeferedCallback<Params> = {
  /** Schedules the callback with `params`. Each call restarts the wait; the last params win. */
  call: (params: Params) => void;
  /** Drops the pending call without running it. */
  cancel: () => void;
  /** Runs the pending call right away. Does nothing if none is pending. */
  commit: () => void;
};

function sameDeps(a: DependencyList, b: DependencyList): boolean {
  return a.length === b.length && a.every((value, i) => Object.is(value, b[i]));
}

/**
 * Debounced callback, memoized like `useCallback`: the function that eventually runs is
 * the one from the latest render in which `deps` changed, so list everything it reads.
 * `call`, `cancel` and `commit` keep the same identity between renders. A pending call
 * survives a deps change and runs with the newest callback.
 *
 */
export function useDeferedCallback<Params = void>(
  callback: (params: Params) => void,
  deps: DependencyList,
  options: DeferedCallbackOptions = {},
): DeferedCallback<Params> {
  const { timeoutMS = 1000, commitOnUnmount = false } = options;
  const callbackRef = useRef(callback);
  const depsRef = useRef(deps);
  const timeoutRef = useRef(timeoutMS);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Wrapped in an object so `undefined` params still count as "pending".
  const pendingRef = useRef<{ params: Params } | undefined>(undefined);

  // Same contract as useCallback: only adopt a new callback when a dependency changed.
  useEffect(() => {
    if (!sameDeps(depsRef.current, deps)) {
      depsRef.current = deps;
      callbackRef.current = callback;
    }
  });

  useEffect(() => {
    timeoutRef.current = timeoutMS;
  }, [timeoutMS]);

  const cancel = useCallback(() => {
    clearTimeout(timerRef.current);
    timerRef.current = undefined;
    pendingRef.current = undefined;
  }, []);

  const commit = useCallback(() => {
    clearTimeout(timerRef.current);
    timerRef.current = undefined;
    const pending = pendingRef.current;
    if (!pending) return;
    pendingRef.current = undefined;
    callbackRef.current(pending.params);
  }, []);

  const call = useCallback(
    (params: Params) => {
      pendingRef.current = { params };
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(commit, timeoutRef.current);
    },
    [commit],
  );

  useEffect(() => {
    return () => {
      if (commitOnUnmount) commit();
      else cancel();
    };
  }, [commitOnUnmount, commit, cancel]);

  return useMemo(() => ({ call, cancel, commit }), [call, cancel, commit]);
}
