import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, expect, test } from "vitest";
import type { ServerTarget } from "../servers/ports.ts";
import { createGlances } from "./glances.ts";

const disk = (device_name: string, mnt_point: string, values = {}) => ({
  device_name,
  mnt_point,
  fs_type: "ext4",
  size: 4_000_000_000_000,
  used: 1_000_000_000_000,
  percent: 25,
  ...values,
});
const disks = [
  disk("/dev/sda2", "/etc/hostname"),
  disk("/dev/sda2", "/rootfs/var/lib/docker"),
  disk("/dev/sda2", "/rootfs"),
  disk("/dev/sdb1", "/rootfs/mnt/films"),
  disk("/dev/loop1", "/rootfs/snap/core", { fs_type: "squashfs", percent: 100 }),
  disk("/dev/sda1", "/rootfs/boot/efi", { size: 500_000_000 }),
];
const gpu = { gpu_id: "amd0", name: "Radeon", proc: 7, mem: null, temperature: 51 };
const sensors = [
  { label: "nvme", value: 40, unit: "C" },
  { label: "Core 0", value: 60, unit: "C" },
  { label: "Package id 0", value: 62, unit: "C" },
];
const adapterNames = ["lo", "eth0", "docker0", "br-0123456789ab", "vetha6a3e81", "br-lan"];
/** The speed has another name in each version, and in version 4 "bytes_recv" is a count. */
const networkInVersion5 = {
  data: [
    ...adapterNames.map((interface_name) => ({
      interface_name,
      bytes_recv: 1_500.5,
      bytes_sent: 0,
      is_up: true,
    })),
    { interface_name: "eth1", bytes_recv: 0, bytes_sent: 0, is_up: false },
  ],
};
const networkInVersion4 = adapterNames.map((interface_name) => ({
  interface_name,
  bytes_recv: 12_004,
  bytes_sent: 0,
  bytes_recv_rate_per_sec: 1_500.5,
  bytes_sent_rate_per_sec: 0,
}));
const memory = { percent: 50, used: 8, total: 16 };
const inVersion5: Record<string, unknown> = {
  "/api/5/mem": memory,
  "/api/5/cpu": { total: 12.5 },
  "/api/5/quicklook": { cpu_name: "Intel(R) Core(TM) i5-8500T CPU @ 2.10GHz" },
  "/api/5/gpu": { data: [gpu] },
  "/api/5/fs": { data: disks },
  "/api/5/network": networkInVersion5,
  "/api/5/sensors": { data: sensors },
  "/api/5/uptime": { seconds: 93_784 },
};
const inVersion4: Record<string, unknown> = {
  "/api/4/mem": memory,
  "/api/4/cpu": { total: 12.5 },
  "/api/4/quicklook": { cpu_name: "Intel(R) Core(TM) i5-8500T CPU @ 2.10GHz" },
  "/api/4/gpu": [gpu],
  "/api/4/fs": disks,
  "/api/4/network": networkInVersion4,
  "/api/4/sensors": sensors,
  "/api/4/uptime": "1 day, 2:03:04",
};

let answers: Record<string, unknown>;
let password: string | null;
let paths: string[];
let server: Server;
let target: ServerTarget;
const read = createGlances({ timeoutInMilliseconds: 300 });

beforeEach(async () => {
  password = null;
  paths = [];
  server = createServer((request, response) => {
    const path = request.url ?? "";
    paths.push(path);
    const login = `Basic ${Buffer.from(`glances:${password}`).toString("base64")}`;
    if (password && request.headers.authorization !== login) return response.writeHead(401).end();
    const answer = answers[path];
    if (answer === undefined) return response.writeHead(404).end("{}");
    response.end(typeof answer === "string" && path === "/" ? answer : JSON.stringify(answer));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  target = {
    address: `http://127.0.0.1:${port}/`,
    username: "",
    password: null,
    acceptsInvalidCertificate: false,
  };
});

afterEach(() => new Promise((resolve) => server.close(resolve)));

test.each([
  ["5", inVersion5],
  ["4", inVersion4],
])("reads the same figures from version %s", async (_, version) => {
  answers = version;
  expect(await read(target)).toEqual({
    isReachable: true,
    figures: {
      processor: {
        name: "Intel Core i5-8500T",
        usedPercent: 12.5,
        temperatureInCelsius: 62,
      },
      memory: { usedPercent: 50, amount: { usedBytes: 8, totalBytes: 16 } },
      gpus: [
        {
          id: "amd0",
          name: "Radeon",
          usedPercent: 7,
          memoryUsedPercent: null,
          temperatureInCelsius: 51,
        },
      ],
      disks: [
        {
          id: "/rootfs",
          name: null,
          usedPercent: 25,
          amount: { usedBytes: 1e12, totalBytes: 4e12 },
        },
        {
          id: "/rootfs/mnt/films",
          name: "/mnt/films",
          usedPercent: 25,
          amount: { usedBytes: 1e12, totalBytes: 4e12 },
        },
      ],
      adapters: [
        { id: "eth0", name: "eth0", receivedPerSecond: 1_500.5, sentPerSecond: 0 },
        { id: "br-lan", name: "br-lan", receivedPerSecond: 1_500.5, sentPerSecond: 0 },
      ],
      uptimeInSeconds: 93_784,
    },
  });
  // From then on it knows which version answers there.
  paths = [];
  await read(target);
  expect(paths).toHaveLength(8);
});

test("leaves out what a server does not say", async () => {
  answers = { "/api/5/mem": memory };
  expect(await read(target)).toMatchObject({
    isReachable: true,
    figures: { processor: null, gpus: [], disks: [], adapters: [], uptimeInSeconds: null },
  });
});

test.each([
  ["no quicklook", undefined],
  ["no name in it", { cpu: 3 }],
  ["an empty name", { cpu_name: "" }],
])("reads the processor without its model when there is %s", async (_, quicklook) => {
  answers = { ...inVersion5, "/api/5/quicklook": quicklook };
  expect(await read(target)).toMatchObject({
    isReachable: true,
    figures: { processor: { name: null, usedPercent: 12.5 } },
  });
});

test("keeps the model of a GPU clean, and empty when it has none", async () => {
  const gpus = [
    { ...gpu, name: "Intel(R)  UHD Graphics 630" },
    { ...gpu, gpu_id: 1, name: null },
  ];
  answers = { ...inVersion5, "/api/5/gpu": { data: gpus } };
  expect(await read(target)).toMatchObject({
    figures: { gpus: [{ name: "Intel UHD Graphics 630" }, { name: "" }] },
  });
});

test("sends the password, and says when it is wrong", async () => {
  answers = inVersion5;
  password = "secret";
  expect(await read(target)).toEqual({ isReachable: false, reason: "wrong-password" });
  expect(await read({ ...target, password: "secret" })).toMatchObject({ isReachable: true });
});

test("tells another program from one that does not answer", async () => {
  answers = {};
  expect(await read(target)).toEqual({ isReachable: false, reason: "not-glances" });
  expect(await read({ ...target, address: "http://127.0.0.1:1" })).toEqual({
    isReachable: false,
    reason: "unreachable",
  });
});
