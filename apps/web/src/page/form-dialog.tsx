import { type ReactNode, useId } from "react";
import { Actions, Button, Dialog } from "../components/index.ts";
import { ErrorMessage } from "../shell/index.ts";

type Props = {
  title: string;
  size?: "small" | "large";
  submitLabel: string;
  isPending: boolean;
  error: Error | null;
  /** Call `close` once the values are saved. */
  onSubmit: (fields: FormData, close: () => void) => void;
  onClose: () => void;
  /** Another action, beside the one that saves. */
  otherAction?: ReactNode;
  children: ReactNode;
};

export function FormDialog(props: Props) {
  const { title, size, submitLabel, isPending, error, onSubmit, onClose, otherAction } = props;
  const formId = useId();
  return (
    <Dialog title={title} size={size ?? "small"} onClose={onClose}>
      <form
        id={formId}
        className="mb-5 flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          // Closed by the browser, which then returns the focus to where it was.
          onSubmit(new FormData(form), () => form.closest("dialog")?.close());
        }}
      >
        {props.children}
        <ErrorMessage error={error} />
      </form>
      <Actions className="justify-between">
        {otherAction}
        <Button
          type="submit"
          form={formId}
          variant="primary"
          disabled={isPending}
          className="ml-auto"
        >
          {submitLabel}
        </Button>
      </Actions>
    </Dialog>
  );
}
