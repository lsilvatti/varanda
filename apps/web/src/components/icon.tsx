import type { ComponentProps, ReactNode } from "react";
import { classes } from "./classes.ts";

/** With room below for what falls from it. */
const highCloud = "M7 15a4 4 0 0 1-.4-8A5.5 5.5 0 0 1 17.3 8 3.5 3.5 0 0 1 17 15Z";

/** Line drawings on a 24 by 24 grid. */
const drawings = {
  add: <path d="M12 5v14M5 12h14" />,
  back: <path d="M19 12H5M11 6l-6 6 6 6" />,
  box: (
    <>
      <path d="M12 3 20 7.5v9L12 21l-8-4.5v-9Z" />
      <path d="M12 12 20 7.5M12 12v9M12 12 4 7.5" />
    </>
  ),
  close: <path d="m6 6 12 12M18 6 6 18" />,
  code: <path d="m8 9-4 3 4 3M16 9l4 3-4 3M13 6l-2 12" />,
  cloud: <path d="M7 19a4.5 4.5 0 0 1-.4-9A6 6 0 0 1 18 11.2 4 4 0 0 1 17.5 19Z" />,
  cloudMoon: (
    <path d="M9 21a4 4 0 0 1-.3-8 5 5 0 0 1 9.5 1.4A3.3 3.3 0 0 1 17.8 21ZM5.5 11A5 5 0 0 1 10 3a4 4 0 0 0 5.5 5" />
  ),
  cloudSun: (
    <path d="M9 21a4 4 0 0 1-.3-8 5 5 0 0 1 9.5 1.4A3.3 3.3 0 0 1 17.8 21ZM5.3 10.7A3.5 3.5 0 1 1 11.4 7.5M8 2v.8M2 8h.8M3.8 3.8l.6.6M12.2 3.8l-.6.6" />
  ),
  duplicate: <path d="M9 9h11v11H9zM5 15H4V4h11v1" />,
  download: <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />,
  down: <path d="m6 10 6 6 6-6" />,
  drizzle: <path d={`${highCloud}M9 18v1M15 18v1M12 20.5v1`} />,
  edit: <path d="m4 20 1-4L16 5l3 3L8 19Z" />,
  film: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M7 4v16M17 4v16M3 10h4M17 10h4M3 14h4M17 14h4" />
    </>
  ),
  fog: <path d={`${highCloud}M5 18.5h14M8 21.5h8`} />,
  gamepad: (
    <>
      <rect x="2" y="7" width="20" height="11" rx="4" />
      <path d="M7 12h4M9 10v4M15.5 11.5v.01M17.5 13.5v.01" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18" />
    </>
  ),
  grip: <path d="M9 6v.01M15 6v.01M9 12v.01M15 12v.01M9 18v.01M15 18v.01" strokeWidth="3" />,
  group: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </>
  ),
  header: <path d="M4 5h16v14H4zM4 10h16M8 7.5v.01" />,
  home: <path d="M3 10.5 12 3l9 7.5M5 10v10h14V10" />,
  left: <path d="m14 6-6 6 6 6" />,
  link: (
    <>
      <path d="M10 13a5 5 0 0 0 7.5.5l2.5-2.5a5 5 0 0 0-7-7l-1.5 1.5" />
      <path d="M14 11a5 5 0 0 0-7.5-.5L4 13a5 5 0 0 0 7 7l1.5-1.5" />
    </>
  ),
  logOut: <path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  moon: <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4 7 7 0 0 0 20 14.5Z" />,
  palette: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="9" cy="10" r="1" fill="currentColor" />
      <circle cx="14" cy="9" r="1" fill="currentColor" />
      <circle cx="15.5" cy="13.5" r="1" fill="currentColor" />
    </>
  ),
  panelLeft: <path d="M4 5h16v14H4zM10 5v14" />,
  panelRight: <path d="M4 5h16v14H4zM14 5v14" />,
  play: <polygon points="6 4 20 12 6 20 6 4" />,
  puzzle: (
    <path d="M19 14v5a1 1 0 0 1-1 1h-4v-1a2 2 0 1 0-4 0v1H6a1 1 0 0 1-1-1v-4h1a2 2 0 1 0 0-4H5V6a1 1 0 0 1 1-1h4v1a2 2 0 1 0 4 0V5h4a1 1 0 0 1 1 1v4h-1a2 2 0 1 0 0 4Z" />
  ),
  radar: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="4" />
      <path d="m12 12 6-6" />
    </>
  ),
  rain: <path d={`${highCloud}M8.5 18l-1 3M12.5 18l-1 3M16.5 18l-1 3`} />,
  redo: <path d="M15 5l4 4-4 4M19 9H9a5 5 0 0 0 0 10h3" />,
  remove: <path d="M5 12h14" />,
  right: <path d="m10 6 6 6-6 6" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
    </>
  ),
  server: (
    <>
      <rect x="3" y="4" width="18" height="6" rx="1.5" />
      <rect x="3" y="14" width="18" height="6" rx="1.5" />
      <circle cx="7" cy="7" r="1" />
      <circle cx="7" cy="17" r="1" />
    </>
  ),
  // From Lucide, under the ISC license.
  settings: (
    <>
      <path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  shield: <path d="M12 3 19 6v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6Z" />,
  snow: (
    <>
      <path d={highCloud} />
      <path d="M8 18.5v.01M12 18.5v.01M16 18.5v.01M10 21.5v.01M14 21.5v.01" strokeWidth="3" />
    </>
  ),
  spark: <path d="m12 3 2.2 6.2L20 12l-5.8 2.8L12 21l-2.2-6.2L4 12l5.8-2.8Z" />,
  subtitles: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M7 13h4M13 13h4M7 16h6" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 3v1.5M12 19.5V21M3 12h1.5M19.5 12H21M5.6 5.6l1.1 1.1M17.3 17.3l1.1 1.1M5.6 18.4l1.1-1.1M17.3 6.7l1.1-1.1" />
    </>
  ),
  thunderstorm: <path d={`${highCloud}M13 15l-2.5 3.5h3L11 22`} />,
  trash: <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v5M14 11v5" />,
  tv: (
    <>
      <rect x="3" y="6" width="18" height="13" rx="2" />
      <path d="m8 3 4 3 4-3" />
    </>
  ),
  undo: <path d="M9 5 5 9l4 4M5 9h10a5 5 0 0 1 0 10h-3" />,
  up: <path d="m6 14 6-6 6 6" />,
  width: <path d="M3 5v14M21 5v14M7 12h10M10 9l-3 3 3 3M14 9l3 3-3 3" />,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof drawings;

type Props = Omit<ComponentProps<"svg">, "name"> & { name: IconName };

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
