import { matchPath } from "react-router";

export const settingsAddress = "/settings";

/** The Settings and every address below them, where custom code never applies. */
export const settingsRoute = `${settingsAddress}/*`;

/** What each section is called in the address, in the order of the menu. */
const sectionNames = {
  general: "general",
  page: "page",
  networks: "access",
  theme: "themes",
  integrations: "integrations",
  customCode: "code",
  export: "export",
} as const;

export type Section = keyof typeof sectionNames;
export const sections = Object.keys(sectionNames) as [Section, ...Section[]];

export const addressOf = (section: Section) => `${settingsAddress}/${sectionNames[section]}`;

/** The address of no section, which shows the list of them when there is no room for both. */
export const isSectionList = (path: string) => matchPath(settingsAddress, path) !== null;

/** The section an address names, or nothing when there is no such section. */
export function sectionAt(path: string): Section | undefined {
  const name = matchPath(`${settingsAddress}/:section`, path)?.params.section;
  return sections.find((section) => sectionNames[section] === name);
}

/** Matches as the router does, so that no spelling shows the screen with custom code applied. */
export const isSettingsAddress = (path: string) => matchPath(settingsRoute, path) !== null;
