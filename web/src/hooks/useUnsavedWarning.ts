import { useEffect } from 'react';
import { useBlocker } from 'react-router';

/**
 * Stops the user from losing answers. Inside the app it returns a blocker for our own dialog. For a
 * refresh or closing the tab, browsers only allow their own message.
 */
export function useUnsavedWarning(isUnsaved: boolean, isSafe: (pathname: string) => boolean) {
  const blocker = useBlocker(
    ({ nextLocation }) => isUnsaved && !isSafe(nextLocation.pathname),
  );
  useEffect(() => {
    if (!isUnsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isUnsaved]);
  return blocker;
}
