import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

const terabyte = 1_000_000_000_000;
const disk = (device: string, path: string, usedPercent: number) => ({
  device_name: device,
  mnt_point: path,
  fs_type: "ext4",
  size: 4 * terabyte,
  used: (usedPercent / 100) * 4 * terabyte,
  percent: usedPercent,
});

type GlancesOptions = {
  disks?: { device: string; path: string; usedPercent: number }[];
};

/** Answers as Glances does, on a server that has everything. Asks for the password "secret". */
export async function startGlances(options: GlancesOptions = {}) {
  const fsDisks = options.disks
    ? options.disks.map(({ device, path, usedPercent }) => disk(device, path, usedPercent))
    : [disk("/dev/sda2", "/rootfs", 41), disk("/dev/sdb1", "/rootfs/mnt/films", 93)];
  const answers: Record<string, unknown> = {
    "/api/5/mem": { percent: 50, used: 16 * 1024 ** 3, total: 32 * 1024 ** 3 },
    "/api/5/cpu": { total: 23 },
    "/api/5/quicklook": { cpu_name: "Intel(R) Core(TM) i5-8500T CPU @ 2.10GHz" },
    "/api/5/gpu": {
      data: [{ gpu_id: "amd0", name: "Radeon", proc: 61, mem: 45, temperature: 58 }],
    },
    "/api/5/fs": { data: fsDisks },
    "/api/5/network": {
      data: [
        { interface_name: "lo", bytes_recv: 900, bytes_sent: 900, is_up: true },
        { interface_name: "eth0", bytes_recv: 12_500_000, bytes_sent: 1_500_000, is_up: true },
      ],
    },
    "/api/5/sensors": { data: [{ label: "Tctl", value: 52, unit: "C" }] },
    "/api/5/uptime": { seconds: 12 * 24 * 60 * 60 },
  };
  const login = `Basic ${Buffer.from("glances:secret").toString("base64")}`;
  const server = createServer((request, response) => {
    if (request.headers.authorization !== login) return response.writeHead(401).end();
    const answer = answers[request.url ?? ""];
    response.writeHead(answer ? 200 : 404).end(JSON.stringify(answer ?? {}));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    address: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    stop() {
      server.closeAllConnections();
      server.close();
    },
  };
}
