import { matchPath } from "react-router";

/** The Settings and every address below them, where custom code never applies. */
export const settingsRoute = "/settings/*";

/** What each section is called in the address, in the order of the menu. */
const sectionNames = {
  identity: "identity",
  general: "general",
  networks: "access",
  theme: "themes",
  customCode: "code",
  export: "export",
} as const;

export type Section = keyof typeof sectionNames;
export const sections = Object.keys(sectionNames) as Section[];

export const addressOf = (section: Section) => `/settings/${sectionNames[section]}`;

/** The section an address shows, or nothing when there is no such section. */
export function sectionAt(path: string): Section | undefined {
  if (matchPath("/settings", path)) return sections[0];
  const name = matchPath("/settings/:section", path)?.params.section;
  return sections.find((section) => sectionNames[section] === name);
}

/** Matches as the router does, so that no spelling shows the screen with custom code applied. */
export const isSettingsAddress = (path: string) => matchPath(settingsRoute, path) !== null;
