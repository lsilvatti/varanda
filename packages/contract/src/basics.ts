import { z } from "zod";

export const nameSchema = z.string().trim().min(1).max(100);

/** Never sent back once stored. The browser only learns that there is one. */
export const secretSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("none") }),
  z.object({ kind: z.literal("stored") }),
  /** There was one, which an Export leaves out. It has to be typed again. */
  z.object({ kind: z.literal("missing") }),
  z.object({ kind: z.literal("typed"), text: z.string().min(1).max(200) }),
]);

/** For what is only tried, and never looked up in what is stored. */
export const transientSecretSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("none") }),
  z.object({ kind: z.literal("typed"), text: z.string().min(1).max(200) }),
]);

export const areUnique = (values: string[]) => new Set(values).size === values.length;
