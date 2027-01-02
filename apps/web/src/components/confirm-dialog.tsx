import type { ReactNode } from "react";
import { Actions } from "./actions.tsx";
import { Button } from "./button.tsx";
import { Dialog } from "./dialog.tsx";

type Props = {
  title: string;
  /** What will happen, when the title cannot say all of it. */
  children?: ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
};

/** Asks before something that cannot be undone. */
export const ConfirmDialog = ({
  title,
  children,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: Props) => (
  <Dialog
    title={title}
    onClose={(value) => (value === "confirm" ? onConfirm : onCancel)()}
    // Otherwise, one opened by Escape takes the dialog below with it at the next Escape. At once,
    // because browsers tell of a closed dialog only later, and until then it could not be asked again.
    onDismiss={onCancel}
  >
    {children && <div className="mb-5 flex flex-col gap-3">{children}</div>}
    <form method="dialog">
      <Actions>
        <Button type="submit">{cancelLabel}</Button>
        <Button type="submit" variant="danger" value="confirm">
          {confirmLabel}
        </Button>
      </Actions>
    </form>
  </Dialog>
);
