import type { Server } from "@varanda/contract";

/** A stored password stays with the address it was given for, so another one asks for it again. */
export function withAddress({ address, password }: Server, changed: string): Partial<Server> {
  const isKept = password.kind !== "stored" || originOf(address) === originOf(changed);
  return { address: changed, password: isKept ? password : { kind: "none" } };
}

/** Remembers only the disks something was chosen for. */
export function withDisk(
  disks: Server["disks"],
  id: string,
  values: Partial<Server["disks"][number]>,
) {
  const disk = { id, name: "", isShown: true, ...disks.find((disk) => disk.id === id), ...values };
  const others = disks.filter((disk) => disk.id !== id);
  return disk.isShown && disk.name === "" ? others : [...others, disk];
}

type Connection = Pick<Server, "address" | "username" | "password" | "acceptsInvalidCertificate">;

/** What decides which Glances answers, trimmed as it is sent. */
export const connectionOf = (server: Connection) => ({
  address: server.address.trim(),
  username: server.username.trim(),
  password: server.password,
  acceptsInvalidCertificate: server.acceptsInvalidCertificate,
});

export const isSameConnection = (one: Connection, other: Connection) =>
  JSON.stringify(connectionOf(one)) === JSON.stringify(connectionOf(other));

const originOf = (address: string) => (URL.canParse(address) ? new URL(address).origin : null);
