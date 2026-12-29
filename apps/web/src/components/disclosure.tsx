import type { ComponentProps } from "react";
import { classes } from "./classes.ts";
import { Icon } from "./icon.tsx";

type Props = ComponentProps<"details"> & { label: string };

/** Things most people never need, one click away. */
export const Disclosure = ({ label, className, children, ...props }: Props) => (
  <details {...props} className={classes("varanda-disclosure", className)}>
    <summary className="varanda-disclosure-label">
      {label}
      <Icon name="down" />
    </summary>
    <div className="varanda-disclosure-content">{children}</div>
  </details>
);
