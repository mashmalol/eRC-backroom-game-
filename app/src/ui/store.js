/** Tiny observable store. No framework, no proxies, explicit patches. */
export function createStore(initial) {
  let state = { ...initial };
  const listeners = new Set();
  return {
    get() {
      return state;
    },
    set(patch, { silent = false } = {}) {
      state = { ...state, ...patch };
      if (!silent) for (const fn of listeners) fn(state);
      return state;
    },
    subscribe(fn, { immediate = true } = {}) {
      listeners.add(fn);
      if (immediate) fn(state);
      return () => listeners.delete(fn);
    },
  };
}
