/**
 * dbEvents.ts
 *
 * Utility to broadcast localStorage write events within the same browser tab.
 *
 * The native `window.storage` event ONLY fires in OTHER tabs/windows.
 * Any component that needs real-time sync within the same tab (e.g. the
 * SuperAdmin panel) must use this custom event system instead.
 */

export const DB_UPDATE_EVENT = 'qrisk-db-updated';

/**
 * Dispatch after any localStorage write that the SuperAdmin panel should
 * reflect immediately.  Pass the key(s) that were changed so listeners can
 * decide whether to react.
 */
export const notifyDbUpdate = (keys: string | string[]) => {
  window.dispatchEvent(
    new CustomEvent(DB_UPDATE_EVENT, {
      detail: { keys: Array.isArray(keys) ? keys : [keys] }
    })
  );
};
