import { isDeepStrictEqual } from "node:util";
import type { PageRequest } from "@varanda/contract";
import { RefusedError } from "../errors.ts";
import type { PageChange } from "./ports.ts";

/** Refuses a Page edited from an outdated one, which would lose what changed since. */
export const replacePage =
  ({ before, after }: PageRequest): PageChange =>
  (current) => {
    if (!isDeepStrictEqual(current, before)) throw new RefusedError("page-changed");
    return after;
  };
