import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "./confirm-dialog.tsx";

type Props = {
  /** What will be deleted. */
  name: string;
  /** For lists, where the name is already beside the button. */
  isShort?: boolean;
  disabled: boolean;
  onDelete: () => void;
};

export function DeleteButton({ name, isShort = false, disabled, onDelete }: Props) {
  const { t } = useTranslation();
  const [isAsking, setIsAsking] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label={t("actions.delete", { name })}
        disabled={disabled}
        onClick={() => setIsAsking(true)}
      >
        {isShort ? t("actions.confirm") : t("actions.delete", { name })}
      </button>
      {isAsking && (
        <ConfirmDialog
          title={t("actions.confirmDelete", { name })}
          confirmLabel={t("actions.confirm")}
          cancelLabel={t("actions.cancel")}
          onCancel={() => setIsAsking(false)}
          onConfirm={() => {
            setIsAsking(false);
            onDelete();
          }}
        />
      )}
    </>
  );
}
