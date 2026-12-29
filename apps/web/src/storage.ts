import type { z } from "zod";

/** What the last visit left behind, for showing it before the server answers. */
export function recall<Schema extends z.ZodType>(
  key: string,
  schema: Schema,
): z.infer<Schema> | undefined {
  try {
    return schema.parse(JSON.parse(localStorage.getItem(key) ?? ""));
  } catch {
    // Nothing saved yet, saved by another version, or storage turned off.
    return undefined;
  }
}

export function remember(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage is full or turned off. The value still arrives with the server's answer.
  }
}
