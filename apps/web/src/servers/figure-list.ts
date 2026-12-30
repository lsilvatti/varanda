import type { Figures, Server, UsageMoment } from "@varanda/contract";

/** One line of a server's Block. */
export type Figure = {
  id: string;
  kind: "processor" | "memory" | "gpu" | "disk";
  /** Null to use the usual one for its kind. */
  name: string | null;
  /** Of the hardware, shown under the name. */
  model?: string | null;
  usedPercent: number | null;
  temperatureInCelsius?: number | null;
  memoryUsedPercent?: number | null;
  amount?: { usedBytes: number; totalBytes: number };
  isAlmostFull: boolean;
  /** Finds it in the history, when it has one. */
  usedAt?: (moment: UsageMoment) => number | null;
};

const almostFullPercent = 90;

type Choices = Pick<Server, "hiddenFigures" | "disks">;

/** What the Administrator wants to see, in the order it is shown. */
export function figureList(figures: Figures, { hiddenFigures, disks }: Choices): Figure[] {
  const { processor, memory, gpus } = figures;
  const isShown = (kind: Server["hiddenFigures"][number]) => !hiddenFigures.includes(kind);
  const temperatureOf = (value: number | null) => (isShown("temperature") ? value : null);
  const list: Figure[] = [];

  if (processor && isShown("processor")) {
    list.push({
      id: "processor",
      kind: "processor",
      name: null,
      model: processor.name,
      usedPercent: processor.usedPercent,
      temperatureInCelsius: temperatureOf(processor.temperatureInCelsius),
      // Working hard for a while is what a processor is for.
      isAlmostFull: false,
      usedAt: ({ processor }) => processor,
    });
  }
  if (memory && isShown("memory")) {
    const { usedPercent, ...amount } = memory;
    list.push({
      id: "memory",
      kind: "memory",
      name: null,
      usedPercent,
      amount,
      isAlmostFull: usedPercent >= almostFullPercent,
      usedAt: ({ memory }) => memory,
    });
  }
  for (const gpu of isShown("gpu") ? gpus : []) {
    list.push({
      id: `gpu ${gpu.id}`,
      kind: "gpu",
      name: null,
      model: gpu.name || null,
      usedPercent: gpu.usedPercent,
      memoryUsedPercent: gpu.memoryUsedPercent,
      temperatureInCelsius: temperatureOf(gpu.temperatureInCelsius),
      isAlmostFull: false,
      usedAt: ({ gpus }) => gpus.find(({ id }) => id === gpu.id)?.usedPercent ?? null,
    });
  }
  for (const disk of isShown("disks") ? figures.disks : []) {
    const choice = disks.find(({ id }) => id === disk.id);
    if (choice && !choice.isShown) continue;
    const { usedPercent, usedBytes, totalBytes } = disk;
    list.push({
      id: `disk ${disk.id}`,
      kind: "disk",
      name: choice?.name || disk.name,
      usedPercent,
      amount: { usedBytes, totalBytes },
      isAlmostFull: usedPercent >= almostFullPercent,
    });
  }
  return list;
}
