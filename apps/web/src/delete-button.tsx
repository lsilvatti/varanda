import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "./confirm-dialog.tsx";

type Props = {
  /** What will be deleted. */
  name: string;
  disabled: boolean;
  onDelete: () => void;
};

export function DeleteButton({ name, disabled, onDelete }: Props) {
  const { t } = useTranslation();
  const [isAsking, setIsAsking] = useState(false);
  return (
    <>
      <button type="button" disabled={disabled} onClick={() => setIsAsking(true)}>
        {t("actions.delete", { name })}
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
