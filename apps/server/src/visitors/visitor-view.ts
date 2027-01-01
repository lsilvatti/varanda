import type {
  FigureDetail,
  FigureKind,
  Figures,
  IntegrationReport,
  Page,
  Server,
  ServerReport,
  Service,
  Settings,
  VisitorIntegration,
  VisitorPage,
} from "@varanda/contract";

/** Whose label is already in the name of each disk or adapter that a Visitor receives. */
const isNamedByPart = (kind: FigureKind) => kind === "disks" || kind === "adapters";

type VisitorBlock = VisitorPage["blocks"][number];

/** Hiding on the screen protects nothing, so what is private never leaves the server. */
export function pageForVisitors({ width, header, blocks }: Page): VisitorPage {
  const { weather, parts } = header;
  const hasWeather = parts.some(({ kind, isShown }) => kind === "weather" && isShown);
  return {
    width,
    header: { ...header, weather: { ...weather, city: hasWeather ? weather.city : null } },
    blocks: blocks.map(
      (block): VisitorBlock =>
        block.kind === "group"
          ? {
              ...block,
              services: block.services.map((service) => ({
                ...service,
                checkAddress: null,
                acceptsInvalidCertificate: false,
                integration: integrationForVisitors(service),
              })),
            }
          : {
              ...block,
              address: "",
              username: "",
              password: { kind: "none" },
              acceptsInvalidCertificate: false,
              figureChoices: block.figureChoices.flatMap(({ isShown, ...choice }) =>
                isShown
                  ? { ...choice, isShown, label: isNamedByPart(choice.kind) ? "" : choice.label }
                  : [],
              ),
              disks: [],
              adapters: [],
            },
    ),
  };
}

/**
 * Which one it is only tells the browser that there are figures to ask for. A Tile shows none, so a
 * Visitor does not learn that it keeps an Integration.
 */
export const integrationForVisitors = ({
  integration,
  shownAs,
}: Pick<Service, "integration" | "shownAs">): VisitorIntegration | null =>
  integration && shownAs === "banner"
    ? {
        integrationId: integration.integrationId,
        key: { kind: "none" },
        credentials: {},
        extraFields: {},
        hiddenFigures: [],
        hidesList: false,
      }
    : null;

/** What is hidden is not in the report. Why something failed is for the Administrator to know. */
export const integrationReportForVisitors = (report: IntegrationReport): IntegrationReport => ({
  ...report,
  failure: null,
});

/** The custom JavaScript may hold keys to other services. */
export const settingsForVisitors = (settings: Settings): Settings => ({
  ...settings,
  customJavaScript: [],
});

type Choices = Pick<Server, "figureChoices" | "disks" | "adapters">;

const askAbout = ({ figureChoices }: Choices) => {
  const choiceOf = (kind: FigureKind) => figureChoices.find((choice) => choice.kind === kind);
  return {
    isShown: (kind: FigureKind) => choiceOf(kind)?.isShown === true,
    /** The detail, or what stands for a server that does not say it. */
    detail: <Value>(kind: FigureKind, detail: FigureDetail, value: Value, missing: Value) =>
      choiceOf(kind)?.hiddenDetails.includes(detail) ? missing : value,
    labelOf: (kind: FigureKind) => choiceOf(kind)?.label,
  };
};

/**
 * Without the figures, details, disks and adapters the Administrator hid, nor where the disks are
 * mounted.
 */
export function reportForVisitors(report: ServerReport, choices: Choices): ServerReport {
  const { figures, history } = report;
  const { isShown } = askAbout(choices);
  const adapters = adaptersForVisitors(choices);
  const places = adapters.shown(figures?.adapters ?? []).map(({ id }) => id);
  return {
    ...report,
    figures: figures && figuresForVisitors(figures, choices),
    history: history.map(({ readAt, processor, memory, gpus, ...moment }) => ({
      readAt,
      processor: isShown("processor") ? processor : null,
      memory: isShown("memory") ? memory : null,
      gpus: isShown("gpu") ? gpus : [],
      adapters: moment.adapters.flatMap(({ id, ...speeds }) =>
        places.includes(id)
          ? { id: `${places.indexOf(id)}`, ...adapters.withoutHidden(speeds) }
          : [],
      ),
    })),
  };
}

type Speeds = Pick<Figures["adapters"][number], "receivedPerSecond" | "sentPerSecond">;

function adaptersForVisitors(choices: Choices) {
  const { isShown, detail } = askAbout(choices);
  return {
    shown: (adapters: Figures["adapters"]) =>
      isShown("adapters")
        ? adapters.filter(({ id }) => choiceFor(choices.adapters, id)?.isShown !== false)
        : [],
    withoutHidden: ({ receivedPerSecond, sentPerSecond }: Speeds): Speeds => ({
      receivedPerSecond: detail("adapters", "received", receivedPerSecond, null),
      sentPerSecond: detail("adapters", "sent", sentPerSecond, null),
    }),
  };
}

const choiceFor = (choices: Server["adapters"], id: string) =>
  choices.find((choice) => choice.id === id);

function figuresForVisitors(figures: Figures, choices: Choices): Figures {
  const { processor, memory, gpus, uptimeInSeconds } = figures;
  const { isShown, detail, labelOf } = askAbout(choices);
  const shownDisks = figures.disks.flatMap((disk) => {
    const choice = choiceFor(choices.disks, disk.id);
    if (choice?.isShown === false) return [];
    return [
      {
        ...disk,
        name: choice?.name || labelOf("disks") || disk.name,
        amount: detail("disks", "amount", disk.amount, null),
      },
    ];
  });
  const adapters = adaptersForVisitors(choices);
  return {
    processor:
      processor && isShown("processor")
        ? {
            ...processor,
            name: detail("processor", "model", processor.name, null),
            temperatureInCelsius: detail(
              "processor",
              "temperature",
              processor.temperatureInCelsius,
              null,
            ),
          }
        : null,
    memory:
      memory && isShown("memory")
        ? { ...memory, amount: detail("memory", "amount", memory.amount, null) }
        : null,
    gpus: isShown("gpu")
      ? gpus.map((gpu) => ({
          ...gpu,
          name: detail("gpu", "model", gpu.name, ""),
          memoryUsedPercent: detail("gpu", "memory", gpu.memoryUsedPercent, null),
          temperatureInCelsius: detail("gpu", "temperature", gpu.temperatureInCelsius, null),
        }))
      : [],
    disks: isShown("disks") ? shownDisks.map((disk, index) => ({ ...disk, id: `${index}` })) : [],
    adapters: adapters.shown(figures.adapters).map(({ id, name, ...speeds }, index) => ({
      id: `${index}`,
      name: choiceFor(choices.adapters, id)?.name || labelOf("adapters") || name,
      ...adapters.withoutHidden(speeds),
    })),
    uptimeInSeconds: isShown("uptime") ? uptimeInSeconds : null,
  };
}
