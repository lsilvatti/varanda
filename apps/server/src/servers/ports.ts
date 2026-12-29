import type { ServerTest } from "@varanda/contract";

export type ServerTarget = {
  address: string;
  username: string;
  password: string | null;
  acceptsInvalidCertificate: boolean;
};

/** Never rejects: whatever goes wrong while reaching a server is one of the reasons. */
export type ReadFigures = (target: ServerTarget) => Promise<ServerTest>;

export interface ServerStore {
  find(id: string): Promise<ServerTarget | undefined>;
}
