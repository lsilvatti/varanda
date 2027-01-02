import { useState } from "react";
import { z } from "zod";
import { recall, remember } from "../storage.ts";

const storageKey = "varanda-collapsed-blocks";
const collapsedSchema = z.array(z.string());

/** Which Blocks are collapsed. Kept by the browser, so that nobody changes the Page of someone else. */
export function useCollapsed() {
  const [collapsedIds, setCollapsedIds] = useState(() => recall(storageKey, collapsedSchema) ?? []);
  return {
    isCollapsed: (id: string) => collapsedIds.includes(id),
    toggle(id: string) {
      const changed = collapsedIds.includes(id)
        ? collapsedIds.filter((collapsed) => collapsed !== id)
        : [...collapsedIds, id];
      setCollapsedIds(changed);
      remember(storageKey, changed);
    },
  };
}
