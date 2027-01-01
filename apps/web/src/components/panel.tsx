import { type ComponentProps, type ReactNode, useId } from "react";
import { classes } from "./classes.ts";
import { Title } from "./title.tsx";

type Props = Omit<ComponentProps<"section">, "title"> & {
  /** Also names the section for screen readers. */
  title?: string;
  /** For a screen that leads the focus to the title, which can then receive it. */
  titleId?: string;
  /** Short subtitle shown beneath the title. */
  description?: ReactNode;
  /** Optional status pill or action aligned beside the title. */
  aside?: ReactNode;
};

/** The surface that keeps its content readable on any wallpaper. */
export function Panel({
  title,
  titleId: givenId,
  description,
  aside,
  className,
  children,
  ...props
}: Props) {
  const ownId = useId();
  const titleId = givenId ?? ownId;
  return (
    <section
      aria-labelledby={title && titleId}
      {...props}
      className={classes("varanda-panel", className)}
    >
      {title &&
        (description || aside ? (
          <div className="varanda-panel-head">
            <div className="min-w-0 flex-1">
              <Title as="h3" id={titleId} tabIndex={givenId ? -1 : undefined}>
                {title}
              </Title>
              {description && <p className="varanda-panel-description">{description}</p>}
            </div>
            {aside}
          </div>
        ) : (
          <Title as="h3" id={titleId} tabIndex={givenId ? -1 : undefined}>
            {title}
          </Title>
        ))}
      {children}
    </section>
  );
}
