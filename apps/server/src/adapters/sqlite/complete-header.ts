import { defaultHeader, type Header, type HeaderPart } from "@varanda/contract";

type SavedHeader = Partial<Omit<Header, "parts">> & { parts?: (HeaderPart | SavedMenu)[] };
/** Was a part of the Header, before it became a button of its own. */
type SavedMenu = Omit<HeaderPart, "kind"> & { kind: "menu" };

const isPart = (part: HeaderPart | SavedMenu): part is HeaderPart => part.kind !== "menu";

/** Adds what did not exist yet when the Header was saved. New parts start hidden, at the end. */
export function completeHeader(saved: SavedHeader | null | undefined): Header {
  const { parts = [], ...values } = saved ?? {};
  const missing = defaultHeader.parts.filter(
    (part) => !parts.some(({ kind }) => kind === part.kind),
  );
  return { ...defaultHeader, ...values, parts: [...parts.filter(isPart), ...missing] };
}
