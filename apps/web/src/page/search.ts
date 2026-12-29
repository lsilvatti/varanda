import { groupsOf, type Page, type SearchEngine } from "@varanda/contract";

const engineAddresses: Record<SearchEngine, string> = {
  google: "https://www.google.com/search",
  duckduckgo: "https://duckduckgo.com/",
  bing: "https://www.bing.com/search",
  brave: "https://search.brave.com/search",
  startpage: "https://www.startpage.com/do/search",
};

/** Groups without a Service to show are left out. Only the editor shows them. */
export function withServicesMatching(page: Page, query: string): Page {
  const wanted = simplified(query);
  return {
    ...page,
    blocks: groupsOf(page)
      .map((group) => ({
        ...group,
        services: group.services.filter(({ name }) => simplified(name).includes(wanted)),
      }))
      .filter(({ services }) => services.length > 0),
  };
}

export function webSearchUrl(engine: SearchEngine, query: string) {
  return `${engineAddresses[engine]}?${new URLSearchParams({ q: query.trim() })}`;
}

/** Ignores case and accents, so that "radio" finds "Rádio". */
const simplified = (text: string) =>
  text.trim().normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
