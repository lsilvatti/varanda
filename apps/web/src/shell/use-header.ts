import { defaultHeader, headerSchema } from "@varanda/contract";
import { useEffect } from "react";
import { usePage } from "../page/use-page.ts";
import { recall, remember } from "../storage.ts";

const storageKey = "varanda-header";

/** From the last visit until the server answers, so that the top does not change while it opens. */
export function useHeader() {
  const header = usePage().data?.header;
  useEffect(() => {
    if (header) remember(storageKey, header);
  }, [header]);
  return header ?? recall(storageKey, headerSchema) ?? defaultHeader;
}
