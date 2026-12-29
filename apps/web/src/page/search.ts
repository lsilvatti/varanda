import type { Block, Page, SearchEngine } from "@varanda/contract";

const engineAddresses: Record<SearchEngine, string> = {
  google: "https://www.google.com/search",
  duckduckgo: "https://duckduckgo.com/",
  bing: "https://www.bing.com/search",
  brave: "https://search.brave.com/search",
  startpage: "https://www.startpage.com/do/search",
};

/**
 * Groups without a Service to show are left out, and so are servers while something is searched.
 * Only the editor always shows them all.
 */
export function withServicesMatching(page: Page, query: string): Page {
  const wanted = simplified(query);
  return {
    ...page,
    blocks: page.blocks.flatMap((block): Block[] => {
      if (block.kind === "server") return wanted ? [] : [block];
      const services = block.services.filter(({ name }) => simplified(name).includes(wanted));
      return services.length > 0 ? [{ ...block, services }] : [];
    }),
  };
}

export function webSearchUrl(engine: SearchEngine, query: string) {
  return `${engineAddresses[engine]}?${new URLSearchParams({ q: query.trim() })}`;
}

/** Ignores case and accents, so that "radio" finds "Rádio". */
const simplified = (text: string) =>
  text.trim().normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
