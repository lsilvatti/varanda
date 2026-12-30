import { type ComponentProps, useId } from "react";
import { classes } from "./classes.ts";
import { Title } from "./title.tsx";

type Props = Omit<ComponentProps<"section">, "title"> & {
  /** Also names the section for screen readers. */
  title?: string;
  /** For a screen that leads the focus to the title, which can then receive it. */
  titleId?: string;
};

/** The surface that keeps its content readable on any wallpaper. */
export function Panel({ title, titleId: givenId, className, children, ...props }: Props) {
  const ownId = useId();
  const titleId = givenId ?? ownId;
  return (
    <section
      aria-labelledby={title && titleId}
      {...props}
      className={classes("varanda-panel", className)}
    >
      {title && (
        <Title as="h3" id={titleId} tabIndex={givenId ? -1 : undefined}>
          {title}
        </Title>
      )}
      {children}
    </section>
  );
}
