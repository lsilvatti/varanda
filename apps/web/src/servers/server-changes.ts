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

const originOf = (address: string) => (URL.canParse(address) ? new URL(address).origin : null);
