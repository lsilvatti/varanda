import type { ComponentProps } from "react";
import { Link } from "react-router";
import { classes } from "./classes.ts";

type Look = {
  /**
   * Primary for the main action of a screen or dialog. Danger for what cannot be undone, and subtle
   * danger for a deletion that can.
   */
  variant?: "primary" | "secondary" | "danger" | "subtle-danger" | "quiet";
  /** Square and round are for a lone icon, which needs an `aria-label`. */
  shape?: "normal" | "square" | "round";
};

type ButtonProps = ComponentProps<"button"> &
  Look & {
    /**
     * Marks a button whose action is still running as unavailable without disabling it, so
     * keyboard focus stays on it while waiting for the answer.
     */
    isBusy?: boolean;
  };

export const Button = ({
  variant = "secondary",
  shape = "normal",
  type = "button",
  isBusy = false,
  disabled,
  "aria-disabled": ariaDisabled,
  onClick,
  className,
  ...props
}: ButtonProps) => {
  const isAriaDisabled = isBusy || ariaDisabled === true || ariaDisabled === "true";
  return (
    <button
      {...props}
      type={type}
      disabled={disabled}
      aria-disabled={disabled ? ariaDisabled : isAriaDisabled ? true : ariaDisabled}
      data-variant={variant}
      data-shape={shape}
      className={classes("varanda-button", className)}
      onClick={(event) => {
        if (isAriaDisabled) {
          event.preventDefault();
          return;
        }
        onClick?.(event);
      }}
    />
  );
};

/** Looks like a button, for what leads to another screen. */
export const LinkButton = ({
  variant = "secondary",
  shape = "normal",
  className,
  ...props
}: ComponentProps<typeof Link> & Look) => (
  <Link
    {...props}
    data-variant={variant}
    data-shape={shape}
    className={classes("varanda-button", className)}
  />
);
