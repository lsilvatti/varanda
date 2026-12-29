import { type ComponentProps, useId } from "react";
import { classes } from "./classes.ts";
import { Title } from "./title.tsx";

type Props = Omit<ComponentProps<"section">, "title"> & {
  /** Also names the section for screen readers. */
  title?: string;
};

/** The surface that keeps its content readable on any wallpaper. */
export function Panel({ title, className, children, ...props }: Props) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={title && titleId}
      /* Lets jump links move focus to a named section. */
      tabIndex={props.id ? -1 : undefined}
      {...props}
      className={classes("varanda-panel", className)}
    >
      {title && (
        <Title as="h3" id={titleId}>
          {title}
        </Title>
      )}
      {children}
    </section>
  );
}
