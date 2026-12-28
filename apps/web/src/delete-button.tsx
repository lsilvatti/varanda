import { useId, useRef } from "react";
import { useTranslation } from "react-i18next";

type Props = {
  /** What will be deleted. */
  name: string;
  disabled: boolean;
  onDelete: () => void;
};

/** Asks before deleting. The browser keeps the focus inside the dialog and closes it on Escape. */
export function DeleteButton({ name, disabled, onDelete }: Props) {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  return (
    <>
      <button type="button" disabled={disabled} onClick={() => dialog.current?.showModal()}>
        {t("actions.delete", { name })}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        className="varanda-dialog m-auto max-w-sm rounded-3xl border-0 bg-panel p-6 text-ink"
      >
        <p id={titleId} className="mb-5 break-words font-semibold text-xl">
          {t("actions.confirmDelete", { name })}
        </p>
        <form method="dialog" className="flex flex-wrap justify-end gap-2">
          <button type="submit" className="border border-control bg-panel text-ink">
            {t("actions.cancel")}
          </button>
          <button type="submit" className="bg-offline text-on-offline" onClick={onDelete}>
            {t("actions.confirm")}
          </button>
        </form>
      </dialog>
    </>
  );
}
