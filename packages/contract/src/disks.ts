/** What Docker puts inside every container, from the disk that holds the system. */
export const insideContainer = /^\/etc\//;

/** Where the disks of the server are usually mounted in the container of Glances. */
const mountedRoot = /^\/(rootfs|host|hostfs)(?=\/|$)/;

/** As the server knows the disk mounted there. Null for the one that holds the system. */
export function nameOfDisk(path: string) {
  const onServer = path.replace(mountedRoot, "");
  return insideContainer.test(path) || onServer === "" || onServer === "/" ? null : onServer;
}
