import { useEffect, useId, useRef } from "react";

type Props = {
  title: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
};

/**
 * Asks before something that cannot be undone. Open for as long as it is rendered. The browser
 * keeps the focus inside, closes it on Escape and returns the focus afterwards.
 */
export function ConfirmDialog({ title, confirmLabel, cancelLabel, onConfirm, onCancel }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => dialog.current?.showModal(), []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      className="varanda-dialog m-auto max-w-sm rounded-3xl border-0 bg-panel p-6 text-ink"
      onClose={(event) => (event.currentTarget.returnValue === "confirm" ? onConfirm : onCancel)()}
    >
      <p id={titleId} className="mb-5 break-words font-semibold text-xl">
        {title}
      </p>
      <form method="dialog" className="flex flex-wrap justify-end gap-2">
        <button type="submit" className="border border-control bg-panel text-ink">
          {cancelLabel}
        </button>
        <button type="submit" value="confirm" className="bg-offline text-on-offline">
          {confirmLabel}
        </button>
      </form>
    </dialog>
  );
}
