import { createContext, useContext, useState } from 'react';

const STORAGE_KEY = 'incident-desk:author';
const AuthorContext = createContext(null);

/**
 * There is no login, so the user types their name once in the header. It is saved in
 * localStorage and used as the author of timeline entries and as the default reporter.
 */
export function AuthorProvider({ children }) {
  const [author, setAuthorState] = useState(() => localStorage.getItem(STORAGE_KEY) || '');

  function setAuthor(name) {
    setAuthorState(name);
    localStorage.setItem(STORAGE_KEY, name);
  }

  return <AuthorContext.Provider value={{ author, setAuthor }}>{children}</AuthorContext.Provider>;
}

// Kept next to its provider on purpose; this only affects hot reload of this one file.
// eslint-disable-next-line react-refresh/only-export-components
export function useAuthor() {
  return useContext(AuthorContext);
}
