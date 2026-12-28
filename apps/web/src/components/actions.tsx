import type { ComponentProps } from "react";
import { classes } from "./classes.ts";

/** Buttons side by side. The main one comes last, at the end of the line. */
export const Actions = ({ className, ...props }: ComponentProps<"div">) => (
  <div {...props} className={classes("varanda-actions", className)} />
);
