export type History<Value> = {
  past: Value[];
  present: Value;
  future: Value[];
  /** The action still going on, such as typing in a field. */
  action?: string | undefined;
};

export const startHistory = <Value>(present: Value): History<Value> => ({
  past: [],
  present,
  future: [],
});

/** Changes made under the same action are undone together: a word, not each of its letters. */
export function changed<Value>(history: History<Value>, present: Value, action?: string) {
  if (present === history.present) return history;
  const isSameAction = action !== undefined && action === history.action;
  const past = isSameAction ? history.past : [...history.past, history.present];
  return { past, present, future: [], action };
}

/** Ends the action, so that the next change is a step of its own. */
export const settled = <Value>(history: History<Value>): History<Value> =>
  history.action === undefined ? history : { ...history, action: undefined };

export function undone<Value>({ past, present, future }: History<Value>): History<Value> {
  const previous = past.at(-1);
  if (previous === undefined) return { past, present, future };
  return { past: past.slice(0, -1), present: previous, future: [present, ...future] };
}

export function redone<Value>({ past, present, future }: History<Value>): History<Value> {
  const [next, ...others] = future;
  if (next === undefined) return { past, present, future };
  return { past: [...past, present], present: next, future: others };
}
