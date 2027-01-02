import { useSyncExternalStore } from "react";

const storageKey = "varanda-editing";

type State = {
  /** Shows the server that the Editing Password was given. */
  token: string | undefined;
  /** Set while the password is being asked for. */
  question: { onUnlocked?: () => void } | undefined;
};

let state: State = { token: readToken(), question: undefined };
const listeners = new Set<() => void>();

/** Kept by the tab alone, so that it lasts through a reload and ends when the page is closed. */
function readToken() {
  try {
    return sessionStorage.getItem(storageKey) ?? undefined;
  } catch {
    // Storage is turned off. Then a reload asks for the password again.
    return undefined;
  }
}

function change(values: Partial<State>) {
  state = { ...state, ...values };
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const editingToken = () => state.token;

export function keepEditingToken(token: string | undefined) {
  try {
    if (token) sessionStorage.setItem(storageKey, token);
    else sessionStorage.removeItem(storageKey);
  } catch {
    // Kept only until the next reload.
  }
  change({ token });
}

/** Shows the window that asks for the Editing Password, over whatever is on the screen. */
export const askToUnlock = (onUnlocked?: () => void) => change({ question: { onUnlocked } });
export const stopAsking = () => change({ question: undefined });

export const useIsUnlocked = () => useSyncExternalStore(subscribe, () => state.token) !== undefined;
export const useUnlockQuestion = () => useSyncExternalStore(subscribe, () => state.question);
