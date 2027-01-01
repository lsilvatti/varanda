import {
  type FigureChoice,
  type FigureStyle,
  type Figures,
  figureOptions,
  type Server,
  type UsageMoment,
} from "@varanda/contract";

/** One line of a server's Block. */
export type Figure = {
  id: string;
  kind: "processor" | "memory" | "gpu" | "disk" | "adapter";
  /** Only for an adapter, which has a figure for each. */
  direction?: "received" | "sent";
  /** Null to use the usual one for its kind. */
  name: string | null;
  shownAs: FigureStyle;
  /** Of the hardware, or the name of the adapter, shown below the drawing. */
  model?: string | null;
  usedPercent: number | null;
  /** In place of the share in use, for an adapter. */
  bytesPerSecond?: number | null;
  temperatureInCelsius?: number | null;
  memoryUsedPercent?: number | null;
  amount?: { usedBytes: number; totalBytes: number } | null;
  isAlmostFull: boolean;
  /** Finds it in the history, when it has one. */
  valueAt?: (moment: UsageMoment) => number | null;
};

type Choices = Pick<
  Server,
  "figuresShownAs" | "figureChoices" | "almostFullPercent" | "disks" | "adapters"
>;

/** What the Administrator wants to see, in the order it is shown. The uptime is not drawn. */
export const figureList = (figures: Figures, choices: Choices): Figure[] =>
  choices.figureChoices
    .filter(({ isShown }) => isShown)
    .flatMap((choice) => figuresOf(choice, figures, choices));

/** The uptime takes a whole line, so it parts the figures above it from those below. */
export function blockContent(figures: Figures, choices: Choices) {
  const { figureChoices } = choices;
  const { uptimeInSeconds } = figures;
  const place = figureChoices.findIndex(({ kind, isShown }) => kind === "uptime" && isShown);
  if (place < 0 || uptimeInSeconds === null) {
    return { above: figureList(figures, choices), uptimeInSeconds: null, below: [] };
  }
  const listOf = (part: FigureChoice[]) => figureList(figures, { ...choices, figureChoices: part });
  return {
    above: listOf(figureChoices.slice(0, place)),
    uptimeInSeconds,
    below: listOf(figureChoices.slice(place + 1)),
  };
}

/** One, one for each GPU or disk, two for each adapter, or none when the server does not say it. */
function figuresOf(choice: FigureChoice, figures: Figures, choices: Choices): Figure[] {
  const { kind, label, hiddenDetails } = choice;
  const { processor, memory, gpus } = figures;
  const { styles } = figureOptions[kind];
  const chosenStyle = choice.shownAs ?? choices.figuresShownAs;
  const usualStyle = styles.includes("meter") ? "meter" : "number";
  const shownAs = styles.includes(chosenStyle) ? chosenStyle : usualStyle;
  const detail = <Value>(name: FigureChoice["hiddenDetails"][number], value: Value) =>
    hiddenDetails.includes(name) ? null : value;
  const { almostFullPercent } = choices;
  const isAlmostFull = (usedPercent: number) =>
    almostFullPercent !== null && usedPercent >= almostFullPercent;
  const common = { name: label || null, shownAs };

  if (kind === "processor" && processor) {
    return [
      {
        ...common,
        id: "processor",
        kind,
        model: detail("model", processor.name),
        usedPercent: processor.usedPercent,
        temperatureInCelsius: detail("temperature", processor.temperatureInCelsius),
        // Working hard for a while is what a processor is for.
        isAlmostFull: false,
        valueAt: ({ processor }) => processor,
      },
    ];
  }
  if (kind === "memory" && memory) {
    return [
      {
        ...common,
        id: "memory",
        kind,
        usedPercent: memory.usedPercent,
        amount: detail("amount", memory.amount),
        isAlmostFull: isAlmostFull(memory.usedPercent),
        valueAt: ({ memory }) => memory,
      },
    ];
  }
  if (kind === "gpu") {
    return gpus.map((gpu) => ({
      ...common,
      id: `gpu ${gpu.id}`,
      kind,
      model: detail("model", gpu.name || null),
      usedPercent: gpu.usedPercent,
      memoryUsedPercent: detail("memory", gpu.memoryUsedPercent),
      temperatureInCelsius: detail("temperature", gpu.temperatureInCelsius),
      isAlmostFull: false,
      valueAt: ({ gpus }) => gpus.find(({ id }) => id === gpu.id)?.usedPercent ?? null,
    }));
  }
  if (kind === "disks") {
    return figures.disks.flatMap((disk): Figure[] => {
      const own = choices.disks.find(({ id }) => id === disk.id);
      if (own && !own.isShown) return [];
      return [
        {
          ...common,
          id: `disk ${disk.id}`,
          kind: "disk",
          name: own?.name || label || disk.name,
          usedPercent: disk.usedPercent,
          amount: detail("amount", disk.amount),
          isAlmostFull: isAlmostFull(disk.usedPercent),
        },
      ];
    });
  }
  if (kind === "adapters") {
    return figures.adapters.flatMap((adapter): Figure[] => {
      const own = choices.adapters.find(({ id }) => id === adapter.id);
      if (own && !own.isShown) return [];
      return directions.flatMap(({ direction, speed }) =>
        // Null for a Visitor, who does not know that it was hidden.
        hiddenDetails.includes(direction) || adapter[speed] === null
          ? []
          : {
              ...common,
              id: `adapter ${adapter.id} ${direction}`,
              kind: "adapter",
              direction,
              name: null,
              model: own?.name || label || adapter.name,
              usedPercent: null,
              bytesPerSecond: adapter[speed],
              isAlmostFull: false,
              valueAt: ({ adapters }) =>
                adapters.find(({ id }) => id === adapter.id)?.[speed] ?? null,
            },
      );
    });
  }
  return [];
}

const directions = [
  { direction: "received", speed: "receivedPerSecond" },
  { direction: "sent", speed: "sentPerSecond" },
] as const;
