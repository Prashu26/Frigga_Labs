const STORAGE_KEY = 'pulswatch.auth.token';

function getStorage() {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export const tokenStorage = Object.freeze({
  get() {
    return getStorage()?.getItem(STORAGE_KEY) ?? null;
  },

  set(token) {
    try {
      getStorage()?.setItem(STORAGE_KEY, token);
    } catch {
      // Storage can be unavailable in private browsing; the in-memory session
      // still works until the page is reloaded.
    }
  },

  clear() {
    try {
      getStorage()?.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage failures during logout.
    }
  },
});
