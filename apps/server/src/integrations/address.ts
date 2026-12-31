import { isSafeRoute, type Service } from "@varanda/contract";
import { IntegrationError } from "./results.ts";

/** Of the Service: the Check Address, because the link may lead to the login of a proxy. */
export const addressOf = ({ url, checkAddress }: Pick<Service, "url" | "checkAddress">) =>
  checkAddress ?? url;

type Route = {
  /** Of the Service. */
  address: string;
  /** From the definition, with "{name}" where each extra field goes. */
  path: string;
  extraFields: Record<string, string>;
};

/**
 * Where a route is asked, always below the address of the Service: the key goes along, and must not
 * reach anything else.
 */
export function routeAddress({ address, path, extraFields }: Route): URL {
  const filled = path.replace(/\{([^{}]*)\}/g, (_placeholder, name) => encoded(extraFields[name]));
  const service = new URL(address);
  const base = service.origin + service.pathname.replace(/\/+$/, "");
  const url = new URL(base + filled);
  // The definition was checked with nothing filled in. What the URL became has the last word.
  if (!isSafeRoute(filled) || !url.href.startsWith(`${base}/`)) {
    throw new IntegrationError("wrong-extra-field");
  }
  url.username = service.username;
  url.password = service.password;
  return url;
}

function encoded(value: string | undefined) {
  if (!value) throw new IntegrationError("missing-extra-field");
  // Encoded, an "@" changes nothing. One in front is only there to name another host.
  if (value.startsWith("@") || !value.isWellFormed()) {
    throw new IntegrationError("wrong-extra-field");
  }
  return encodeURIComponent(value);
}
