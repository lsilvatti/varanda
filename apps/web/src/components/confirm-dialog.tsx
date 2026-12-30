import { Actions } from "./actions.tsx";
import { Button } from "./button.tsx";
import { Dialog } from "./dialog.tsx";

type Props = {
  title: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
};

/** Asks before something that cannot be undone. */
export const ConfirmDialog = ({ title, confirmLabel, cancelLabel, onConfirm, onCancel }: Props) => (
  <Dialog
    title={title}
    onClose={(value) => (value === "confirm" ? onConfirm : onCancel)()}
    // Otherwise, one opened by Escape takes the dialog below with it at the next Escape.
    onDismiss={(dialog) => dialog.close()}
  >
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
