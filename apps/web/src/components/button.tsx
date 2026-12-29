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

export const Button = ({
  variant = "secondary",
  shape = "normal",
  type = "button",
  className,
  ...props
}: ComponentProps<"button"> & Look) => (
  <button
    {...props}
    type={type}
    data-variant={variant}
    data-shape={shape}
    className={classes("varanda-button", className)}
  />
);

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
