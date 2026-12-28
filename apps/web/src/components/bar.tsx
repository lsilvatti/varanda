import type { ComponentProps } from "react";
import { classes } from "./classes.ts";

/** A strip as tall as the name of the installation, for the top of a screen. */
export const Bar = ({ className, ...props }: ComponentProps<"div">) => (
  <div {...props} className={classes("varanda-bar", className)} />
);
