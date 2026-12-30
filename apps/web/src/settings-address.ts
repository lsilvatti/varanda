import { matchPath } from "react-router";

/** The Settings and every address below them, where custom code never applies. */
export const settingsRoute = "/settings/*";

/** Matches as the router does, so that no spelling shows the screen with custom code applied. */
export const isSettingsAddress = (path: string) => matchPath(settingsRoute, path) !== null;
