import { defaultHeader, type Header } from "@varanda/contract";

/** Adds what did not exist yet when the Header was saved. New parts start hidden, beside the menu. */
export function completeHeader(saved: Partial<Header> | null | undefined): Header {
  const { parts = [], ...values } = saved ?? {};
  const missing = defaultHeader.parts.filter(
    (part) => !parts.some(({ kind }) => kind === part.kind),
  );
  const menu = parts.findIndex(({ kind }) => kind === "menu");
  return {
    ...defaultHeader,
    ...values,
    parts: menu < 0 ? defaultHeader.parts : parts.toSpliced(menu, 0, ...missing),
  };
}
