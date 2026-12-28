import type { ComponentProps, ReactNode } from "react";
import { classes } from "./classes.ts";

/** Line drawings on a 24 by 24 grid. */
const drawings = {
  add: <path d="M12 5v14M5 12h14" />,
  back: <path d="M19 12H5M11 6l-6 6 6 6" />,
  down: <path d="m6 10 6 6 6-6" />,
  edit: <path d="m4 20 1-4L16 5l3 3L8 19Z" />,
  grip: <path d="M9 6v.01M15 6v.01M9 12v.01M15 12v.01M9 18v.01M15 18v.01" strokeWidth="3" />,
  logOut: <path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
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
  up: <path d="m6 14 6-6 6 6" />,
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
