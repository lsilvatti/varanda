/** Marks a field whose text is not part of what is edited, so that the browser undoes what is typed. */
export const ownUndo = { "data-own-undo": true };

export const hasOwnUndo = (target: EventTarget | null) =>
  target instanceof Element && target.closest("[data-own-undo]") !== null;
