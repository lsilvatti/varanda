import { type ComponentProps, type ReactNode, useId, useLayoutEffect, useRef } from "react";
import { classes } from "./classes.ts";
import { mergeRefs } from "./merge-refs.ts";
import { Title } from "./title.tsx";

type Props = Omit<ComponentProps<"dialog">, "onClose" | "title"> & {
  title: string;
  /** `wide` also keeps its height, so that its tabs stay in place when they change what it holds. */
  size?: "small" | "large" | "wide";
  /** Beside the title, for actions on the whole dialog that are always in sight. */
  tools?: ReactNode;
  /** Kept at the bottom of the dialog while its content scrolls. */
  footer?: ReactNode;
  /** Receives the value of the button that closed it, or nothing after Escape. */
  onClose: (value: string) => void;
  /** Takes over Escape and the back gesture, which then close nothing by themselves. */
  onDismiss?: (dialog: HTMLDialogElement) => void;
};

/**
 * Open for as long as it is rendered. The browser keeps the focus inside, closes it on Escape and
 * returns the focus afterwards.
 */
export function Dialog({
  title,
  size = "small",
  tools,
  footer,
  onClose,
  onDismiss,
  className,
  children,
  ref,
  ...props
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const ignoredClose = useRef(0);
  const titleId = useId();
  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (!element.open) element.showModal();
    return () => {
      // Close before React removes the element, so the browser returns the focus to where it was.
      if (!element.open || typeof element.close !== "function") return;
      ignoredClose.current += 1;
      element.close();
    };
  }, []);
  const heading = (
    <div className="varanda-dialog-heading">
      <Title as="h2" id={titleId}>
        {title}
      </Title>
      {tools && <div className="varanda-dialog-tools">{tools}</div>}
    </div>
  );

  return (
    <dialog
      {...props}
      ref={mergeRefs(dialog, ref)}
      aria-labelledby={titleId}
      data-size={size}
      className={classes("varanda-dialog", className)}
      onClose={(event) => {
        if (ignoredClose.current > 0) {
          ignoredClose.current -= 1;
          return;
        }
        onClose(event.currentTarget.returnValue);
      }}
      // Stopped at the key, because browsers do not let a second Escape be refused later.
      onKeyDown={(event) => {
        if (!onDismiss || event.key !== "Escape" || event.nativeEvent.isComposing) return;
        event.preventDefault();
        onDismiss(event.currentTarget);
      }}
      // What asks to close without a key, such as the back gesture of a phone.
      onCancel={(event) => {
        // A file picker that is closed sends the same event, which passes through here.
        if (!onDismiss || event.target !== event.currentTarget) return;
        event.preventDefault();
        onDismiss(event.currentTarget);
      }}
    >
      {footer ? (
        <>
          {heading}
          <div className="varanda-dialog-body">{children}</div>
          <div className="varanda-dialog-footer">{footer}</div>
        </>
      ) : (
        <>
          {heading}
          {children}
        </>
      )}
    </dialog>
  );
}
