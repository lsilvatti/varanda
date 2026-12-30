import type { ComponentProps } from "react";
import { classes } from "./classes.ts";

type Props = ComponentProps<"div"> & {
  /** On a wide screen. Narrower ones show fewer, and so does a narrow place for four. */
  count: 2 | 3 | 4;
};

export const Columns = ({ count, className, ...props }: Props) => (
  <div {...props} data-count={count} className={classes("varanda-columns", className)} />
);
