import type { ComponentProps } from "react";
import { classes } from "./classes.ts";

type Props = ComponentProps<"p"> & { as?: "p" | "h2" };

/** A small panel behind a short text that would otherwise stand on the wallpaper. */
export const Plate = ({ as: Element = "p", className, ...props }: Props) => (
  <Element {...props} className={classes("varanda-plate", className)} />
);
