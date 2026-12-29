import type { ComponentProps, ReactNode } from "react";
import { classes } from "./classes.ts";

/** Line drawings on a 24 by 24 grid. */
const drawings = {
  add: <path d="M12 5v14M5 12h14" />,
  back: <path d="M19 12H5M11 6l-6 6 6 6" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  down: <path d="m6 10 6 6 6-6" />,
  edit: <path d="m4 20 1-4L16 5l3 3L8 19Z" />,
  grip: <path d="M9 6v.01M15 6v.01M9 12v.01M15 12v.01M9 18v.01M15 18v.01" strokeWidth="3" />,
  header: <path d="M4 5h16v14H4zM4 10h16M8 7.5v.01" />,
  logOut: <path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  redo: <path d="M15 5l4 4-4 4M19 9H9a5 5 0 0 0 0 10h3" />,
  remove: <path d="M5 12h14" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
    </>
  ),
  settings: (
    <>
      <path d="M4 7h9M19 7h1M4 17h1M11 17h9" />
      <circle cx="16" cy="7" r="3" />
      <circle cx="8" cy="17" r="3" />
    </>
  ),
  undo: <path d="M9 5 5 9l4 4M5 9h10a5 5 0 0 1 0 10h-3" />,
  up: <path d="m6 14 6-6 6 6" />,
  width: <path d="M3 5v14M21 5v14M7 12h10M10 9l-3 3 3 3M14 9l3 3-3 3" />,
} satisfies Record<string, ReactNode>;

type Props = Omit<ComponentProps<"svg">, "name"> & { name: keyof typeof drawings };

/** In the color of the text around it. Hidden from screen readers, so its button needs a label. */
export const Icon = ({ name, className, ...props }: Props) => (
  <svg
    {...props}
    aria-hidden="true"
    viewBox="0 0 24 24"
    className={classes("varanda-icon", className)}
  >
    {drawings[name]}
  </svg>
);
