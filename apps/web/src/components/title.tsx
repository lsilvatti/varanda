import type { ComponentProps } from "react";
import { classes } from "./classes.ts";

type Props = ComponentProps<"h2"> & {
  as: "h2" | "h3" | "h4" | "legend";
  size?: "small" | "normal";
};

/** The element follows the outline of the screen, and the size follows its look. */
export const Title = ({ as: Element, size = "normal", className, ...props }: Props) => (
  // The attributes of these elements are the same, which their types do not say.
  <Element
    {...(props as ComponentProps<"h2"> & ComponentProps<"legend">)}
    data-size={size}
    className={classes("varanda-title", className)}
  />
);
