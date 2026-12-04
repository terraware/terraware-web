import { useCallback, useEffect, useRef } from 'react';
import { type Blocker, useBeforeUnload, useBlocker } from 'react-router';

type UnsavedChangesWarning = {
  /**
   * Lets the next navigation through without a warning. Call it from the exits the page offers
   * itself, such as saving or cancelling, which leave nothing unsaved behind.
   */
  allowNavigation: () => void;
  /** Blocked while the user is being asked whether to leave; answer it with `proceed` or `reset`. */
  blocker: Blocker;
};

/**
 * Warns before work in progress is thrown away: the browser's own prompt when the tab is closed or
 * reloaded, which is the only one it allows there, and a blocked navigation for a move to another
 * page in the application, which the caller answers with a dialog.
 *
 * Requires a data router, which the application has and `renderWithProviders` takes an option for.
 */
const useUnsavedChangesWarning = (hasUnsavedChanges: boolean): UnsavedChangesWarning => {
  // The router is handed the rule in a layout effect, so a rule closing over this render's values
  // would still be the previous one when a click changes them and navigates in the same tick.
  // Reading them as they are when the navigation happens avoids that.
  const unsavedChanges = useRef(hasUnsavedChanges);
  const navigationAllowed = useRef(false);

  useEffect(() => {
    unsavedChanges.current = hasUnsavedChanges;
  }, [hasUnsavedChanges]);

  const allowNavigation = useCallback(() => {
    navigationAllowed.current = true;
  }, []);

  const blocker = useBlocker(
    useCallback(({ currentLocation, nextLocation }) => {
      if (navigationAllowed.current) {
        return false;
      }

      return unsavedChanges.current && currentLocation.pathname !== nextLocation.pathname;
    }, [])
  );

  useBeforeUnload(
    useCallback((event: BeforeUnloadEvent) => {
      if (unsavedChanges.current) {
        event.preventDefault();
        // Safari, and Chrome before 119, only put up their prompt for an event carrying a value.
        event.returnValue = true;
      }
    }, [])
  );

  return { allowNavigation, blocker };
};

export default useUnsavedChangesWarning;
