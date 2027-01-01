import { text } from "node:stream/consumers";
import { type Figures, insideContainer, nameOfDisk, type ServerTest } from "@varanda/contract";
import { z } from "zod";
import { modelName } from "../servers/model-name.ts";
import type { ReadFigures, ServerTarget } from "../servers/ports.ts";
import { isCertificateError, request } from "./http-client.ts";

/** Versions 5 and 4 of Glances, which differ in their addresses and in the form of some answers. */
const apis = [5, 4];
const defaultUsername = "glances";

type Reason = Extract<ServerTest, { isReachable: false }>["reason"];

class GlancesError extends Error {
  readonly reason: Reason;

  constructor(reason: Reason) {
    super(reason);
    this.reason = reason;
  }
}

/** Reads the figures of a server from the Glances that runs on it. See ADR 0006. */
export function createGlances({ timeoutInMilliseconds = 5_000 } = {}): ReadFigures {
  /** Which one each address answered to, so that the others are not tried every time. */
  const knownApis = new Map<string, number>();

  /** Undefined for what this Glances does not have, or was told not to collect. */
  async function get(target: ServerTarget, api: number, plugin: string): Promise<unknown> {
    const { username, password, acceptsInvalidCertificate } = target;
    const login = Buffer.from(`${username || defaultUsername}:${password}`).toString("base64");
    const address = `${target.address.replace(/\/+$/, "")}/api/${api}/${plugin}`;
    const response = await request(address, {
      acceptsInvalidCertificate,
      timeoutInMilliseconds,
      headers: password === null ? {} : { Authorization: `Basic ${login}` },
    });
    const { statusCode = 0 } = response;
    if (statusCode === 200) return parsed(await text(response));
    response.destroy();
    if (statusCode === 401 || statusCode === 403) throw new GlancesError("wrong-password");
    if (statusCode >= 500) throw new GlancesError("unreachable");
    return undefined;
  }

  async function read(target: ServerTarget): Promise<Figures> {
    const known = knownApis.get(target.address);
    for (const api of [...apis].sort((a, b) => Number(b === known) - Number(a === known))) {
      const memory = memorySchema.safeParse(await get(target, api, "mem"));
      if (!memory.success) continue;
      knownApis.set(target.address, api);
      const [processor, quicklook, gpus, disks, network, sensors, uptime] = await Promise.all(
        ["cpu", "quicklook", "gpu", "fs", "network", "sensors", "uptime"].map((plugin) =>
          get(target, api, plugin),
        ),
      );
      const { percent, used, total } = memory.data;
      const usage = processorSchema.safeParse(processor).data;
      return {
        processor: usage
          ? {
              name: modelName(quicklookSchema.safeParse(quicklook).data?.cpu_name ?? ""),
              usedPercent: usage.total,
              temperatureInCelsius: processorTemperature(sensors),
            }
          : null,
        memory: { usedPercent: percent, amount: { usedBytes: used, totalBytes: total } },
        gpus: listOf(gpuSchema, gpus).map(({ gpu_id: id, name, proc, mem, temperature }) => ({
          id: String(id),
          name: modelName(name ?? "") ?? "",
          usedPercent: proc,
          memoryUsedPercent: mem,
          temperatureInCelsius: temperature,
        })),
        disks: toDisks(listOf(fileSystemSchema, disks)),
        adapters: toAdapters(listOf(adapterSchema, network)),
        uptimeInSeconds: toSeconds(uptime),
      };
    }
    throw new GlancesError("not-glances");
  }

  return async (target) => {
    try {
      return { isReachable: true, figures: await read(target) };
    } catch (error) {
      return { isReachable: false, reason: reasonOf(error) };
    }
  };
}

function reasonOf(error: unknown): Reason {
  if (error instanceof GlancesError) return error.reason;
  return isCertificateError(error) ? "invalid-certificate" : "unreachable";
}

function parsed(json: string): unknown {
  try {
    return JSON.parse(json);
  } catch {
    return undefined;
  }
}

const amount = z.number().min(0);
const optionalAmount = amount.nullable().catch(null);

const processorSchema = z.object({ total: amount });
const quicklookSchema = z.object({ cpu_name: z.string() });
const memorySchema = z.object({ percent: amount, used: amount, total: amount });
const gpuSchema = z.object({
  gpu_id: z.union([z.string(), z.number()]),
  name: z.string().nullable().catch(null),
  proc: optionalAmount,
  mem: optionalAmount,
  temperature: optionalAmount,
});
const fileSystemSchema = z.object({
  device_name: z.string(),
  mnt_point: z.string(),
  fs_type: z.string(),
  size: amount,
  used: amount,
  percent: amount,
});
/** In version 5 "bytes_recv" is already a speed. In version 4 it is a count, beside the speed. */
const adapterSchema = z.object({
  interface_name: z.string().min(1),
  bytes_recv: amount,
  bytes_sent: amount,
  bytes_recv_rate_per_sec: optionalAmount,
  bytes_sent_rate_per_sec: optionalAmount,
  is_up: z.boolean().catch(true),
});
const sensorSchema = z.object({ label: z.string(), value: z.number(), unit: z.string() });

/** Version 5 wraps every list. What is not in the expected form is left out. */
function listOf<Schema extends z.ZodType>(schema: Schema, answer: unknown): z.infer<Schema>[] {
  const list = z.object({ data: z.array(z.unknown()) }).safeParse(answer).data?.data ?? answer;
  if (!Array.isArray(list)) return [];
  return list.flatMap((item) => schema.safeParse(item).data ?? []);
}

/** Read-only images and memory, which are always full or say nothing about a disk. */
const withoutDisk = new Set(["squashfs", "erofs", "iso9660", "overlay", "tmpfs", "devtmpfs"]);
/** Below this it is a part of the system, such as the one it starts from. */
const smallestDisk = 1_000_000_000;

/** Each disk once: a container sees the same one in many places. */
function toDisks(fileSystems: z.infer<typeof fileSystemSchema>[]): Figures["disks"] {
  const disks = fileSystems
    .filter(({ fs_type, size }) => !withoutDisk.has(fs_type) && size >= smallestDisk)
    .sort((a, b) => preference(a.mnt_point) - preference(b.mnt_point));
  const devices = new Set<string>();
  return disks
    .filter(({ device_name }) => !devices.has(device_name) && devices.add(device_name))
    .map(({ mnt_point, percent, used, size }) => ({
      id: mnt_point,
      name: nameOfDisk(mnt_point),
      usedPercent: percent,
      amount: { usedBytes: used, totalBytes: size },
    }));
}

/** The shortest path is the one that shows the whole disk. */
const preference = (path: string) => path.length + (insideContainer.test(path) ? 10_000 : 0);

/**
 * What a server uses to talk to itself, and what containers and virtual machines are plugged into.
 * They come and go, and repeat what passes through the real adapters.
 */
const internalAdapter =
  /^(lo\d*$|loopback|veth|docker\d|br-[0-9a-f]{12}$|virbr|vnet|tap|fwbr|fwln|fwpr|cali|cni|flannel)/i;

const toAdapters = (adapters: z.infer<typeof adapterSchema>[]): Figures["adapters"] =>
  adapters
    .filter(({ interface_name, is_up }) => is_up && !internalAdapter.test(interface_name))
    .map((adapter) => ({
      id: adapter.interface_name,
      name: adapter.interface_name,
      receivedPerSecond: adapter.bytes_recv_rate_per_sec ?? adapter.bytes_recv,
      sentPerSecond: adapter.bytes_sent_rate_per_sec ?? adapter.bytes_sent,
    }));

/** Of the whole processor when there is one, or of its first core. */
function processorTemperature(answer: unknown) {
  const sensors = listOf(sensorSchema, answer).filter(({ unit }) => unit === "C" || unit === "F");
  const sensor =
    sensors.find(({ label }) => /package|tctl|tdie|cpu|k10temp|soc/i.test(label)) ??
    sensors.find(({ label }) => /^core/i.test(label));
  if (!sensor) return null;
  return sensor.unit === "F" ? ((sensor.value - 32) * 5) / 9 : sensor.value;
}

/** A number in version 5. In version 4 a text, such as "3 days, 10:40:04". */
function toSeconds(answer: unknown) {
  const seconds = z.object({ seconds: amount }).safeParse(answer).data?.seconds;
  if (seconds !== undefined) return seconds;
  const written = typeof answer === "string" && /^(?:(\d+) days?, )?(\d+):(\d+):(\d+)/.exec(answer);
  if (!written) return null;
  const [days = 0, hours = 0, minutes = 0, rest = 0] = written
    .slice(1)
    .map((part) => Number(part ?? 0));
  return ((days * 24 + hours) * 60 + minutes) * 60 + rest;
}
