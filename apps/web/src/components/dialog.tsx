import { type ComponentProps, type ReactNode, useEffect, useId, useRef } from "react";
import { classes } from "./classes.ts";
import { Title } from "./title.tsx";

type Props = Omit<ComponentProps<"dialog">, "onClose" | "title"> & {
  title: string;
  size?: "small" | "large";
  /** Kept at the bottom of the dialog while its content scrolls. */
  footer?: ReactNode;
  /** Receives the value of the button that closed it, or nothing after Escape. */
  onClose: (value: string) => void;
};

/**
 * Open for as long as it is rendered. The browser keeps the focus inside, closes it on Escape and
 * returns the focus afterwards.
 */
export function Dialog({
  title,
  size = "small",
  footer,
  onClose,
  className,
  children,
  ...props
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => dialog.current?.showModal(), []);

  return (
    <dialog
      {...props}
      ref={dialog}
      aria-labelledby={titleId}
      data-size={size}
      className={classes("varanda-dialog", className)}
      onClose={(event) => onClose(event.currentTarget.returnValue)}
    >
      {footer ? (
        <>
          <Title as="h2" id={titleId}>
            {title}
          </Title>
          <div className="varanda-dialog-body">{children}</div>
          <div className="varanda-dialog-footer">{footer}</div>
        </>
      ) : (
        <>
          <Title as="h2" id={titleId} className="mb-5">
            {title}
          </Title>
          {children}
        </>
      )}
    </dialog>
  );
}
