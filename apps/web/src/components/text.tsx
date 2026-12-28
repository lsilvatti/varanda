import type { ComponentProps } from "react";
import { classes } from "./classes.ts";

export const HelpText = ({ className, ...props }: ComponentProps<"small">) => (
  <small {...props} className={classes("varanda-help", className)} />
);

/** Read aloud as soon as it appears. */
export const ErrorText = ({ className, ...props }: ComponentProps<"p">) => (
  <p role="alert" {...props} className={classes("varanda-error", className)} />
);

/** Appears only when the wait is long enough to notice, instead of flashing on every visit. */
export const LoadingText = ({ className, ...props }: ComponentProps<"p">) => (
  <p {...props} className={classes("varanda-loading", className)} />
);
