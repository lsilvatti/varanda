import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, ConfirmDialog } from "../components/index.ts";

type Props = {
  /** What will be deleted. */
  name: string;
  /** For lists, where the name is already beside the button. */
  isShort?: boolean;
  disabled?: boolean;
  onDelete: () => void;
};

export function DeleteButton({ name, isShort = false, disabled = false, onDelete }: Props) {
  const { t } = useTranslation();
  const [isAsking, setIsAsking] = useState(false);
  const label = t("actions.delete", { name });
  return (
    <>
      <Button aria-label={label} disabled={disabled} onClick={() => setIsAsking(true)}>
        {isShort ? t("actions.confirm") : label}
      </Button>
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
