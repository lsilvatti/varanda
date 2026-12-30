import type { ComponentProps } from "react";
import { classes } from "./classes.ts";
import { Icon } from "./icon.tsx";

type Props = ComponentProps<"details"> & {
  label: string;
  /** Says that something is set inside while closed: seen as a dot, and read after the label. */
  mark?: string | undefined;
};

/** Things most people never need, one click away. */
export const Disclosure = ({ label, mark, className, children, ...props }: Props) => (
  <details {...props} className={classes("varanda-disclosure", className)}>
    <summary className="varanda-disclosure-label">
      <span>
        {label}
        {mark && (
          <>
            {" "}
            <span className="varanda-disclosure-mark">
              <span className="sr-only">({mark})</span>
            </span>
          </>
        )}
      </span>
      <Icon name="down" />
    </summary>
    <div className="varanda-disclosure-content">{children}</div>
  </details>
);
