import { groupsOf, type Icon, type Page, type Service } from "@varanda/contract";
import { useEffect, useRef } from "react";
import { searchIcons } from "../api.ts";
import { withServiceChanged } from "../page/page-changes.ts";
import type { DraftPage } from "../page/use-draft-page.ts";
import { chooseIcon } from "./choose-icon.ts";

/** Long enough for a pause in typing not to count as the end of the name. */
const pauseInMilliseconds = 700;

type Decision = { name: string; icon: Icon | null };

/**
 * Gives a new Service the icon with exactly its name. It never replaces what the Administrator
 * chose, nor returns after being removed, and follows the name while that is still changing.
 */
export function useAutomaticIcons({ before, page, change }: DraftPage) {
  const decisions = useRef(new Map<string, Decision>());

  useEffect(() => {
    const existing = new Set(servicesOf(before).map(({ id }) => id));
    const waiting = servicesOf(page).filter(
      (service) => !existing.has(service.id) && isUndecided(service, decisions.current),
    );
    if (waiting.length === 0) return;
    const timer = setTimeout(() => {
      for (const service of waiting) decide(service);
    }, pauseInMilliseconds);
    return () => clearTimeout(timer);

    async function decide({ id, name, icon: previous }: Service) {
      decisions.current.set(id, { name, icon: previous });
      const icon = await findIcon(name);
      if (!icon && !previous) return;
      // Something may have changed while waiting for the answer.
      if (decisions.current.get(id)?.name !== name) return;
      decisions.current.set(id, { name, icon });
      change((page) => {
        const current = servicesOf(page).find((service) => service.id === id);
        const isUnchanged = current?.name === name && current.icon === previous;
        return isUnchanged ? withServiceChanged(page, id, { icon }) : page;
        // Undone together with the name it came from.
      }, `${id} name`);
    }
  }, [before, page, change]);
}

function isUndecided({ id, name, icon }: Service, decisions: Map<string, Decision>) {
  const decision = decisions.get(id);
  return name.trim() !== "" && name !== decision?.name && icon === (decision?.icon ?? null);
}

/** Without the collection there is simply no icon. Looking for one by hand says why. */
async function findIcon(name: string) {
  try {
    const { exact } = await searchIcons(name);
    return exact ? await chooseIcon(exact) : null;
  } catch {
    return null;
  }
}

const servicesOf = (page: Page) => groupsOf(page).flatMap(({ services }) => services);
