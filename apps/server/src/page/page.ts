import { isDeepStrictEqual } from "node:util";
import type { Page, PageRequest } from "@varanda/contract";
import { RefusedError } from "../errors.ts";
import { isSameOrigin } from "../servers/address.ts";
import type { PageChange } from "./ports.ts";

/**
 * Refuses a Page edited from an outdated one, which would lose what changed since, and a stored
 * password for a server at another address, which would receive it.
 */
export const replacePage =
  ({ before, after }: PageRequest): PageChange =>
  (current) => {
    if (!isDeepStrictEqual(current, before)) throw new RefusedError("page-changed");
    for (const { id, address, password } of serversOf(after)) {
      const known = serversOf(current).find((server) => server.id === id);
      const hasStoredPassword =
        known?.password.kind === "stored" && isSameOrigin(known.address, address);
      if (password.kind === "stored" && !hasStoredPassword)
        throw new RefusedError("invalid-request");
    }
    return after;
  };

const serversOf = ({ blocks }: Page) => blocks.filter((block) => block.kind === "server");
