import { z } from "zod";

export const installationSchema = z.object({
  /** "needs-setup" until the Administrator password has been created. */
  state: z.enum(["needs-setup", "ready"]),
});

export type Installation = z.infer<typeof installationSchema>;
