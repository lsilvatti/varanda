import type { ErrorCode } from "@varanda/contract";
import express, { type RequestHandler } from "express";
import { RefusedError } from "../../errors.ts";

type Refusals = { tooLarge: ErrorCode; notAccepted: ErrorCode };

/** Reads an uploaded file of JSON, with a limit of its own and refusals that name the file. */
export function receiveJsonFile(limit: number, refusals: Refusals): RequestHandler {
  const read = express.json({ limit });
  return (request, response, next) =>
    read(request, response, (error) => {
      if (!error) return next();
      const isTooLarge = error.type === "entity.too.large";
      next(new RefusedError(isTooLarge ? refusals.tooLarge : refusals.notAccepted));
    });
}
