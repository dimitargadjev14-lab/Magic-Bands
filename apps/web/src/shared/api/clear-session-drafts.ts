export function clearSessionDrafts() {
  try {
    for (const key of Object.keys(sessionStorage)) {
      if (key.startsWith('magic-draft-')) sessionStorage.removeItem(key);
    }
  } catch {
    /* Logout still succeeds when browser storage is blocked. */
  }
}
