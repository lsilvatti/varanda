/** The component's own class, then the ones it was given, which win because they are utilities. */
export const classes = (...names: (string | undefined)[]) => names.filter(Boolean).join(" ");
