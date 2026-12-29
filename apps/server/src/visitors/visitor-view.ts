import type { Figures, Page, Server, ServerReport, Settings, VisitorPage } from "@varanda/contract";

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
              })),
            }
          : {
              ...block,
              address: "",
              username: "",
              password: { kind: "none" },
              acceptsInvalidCertificate: false,
              hiddenFigures: [],
              disks: [],
            },
    ),
  };
}

/** The custom JavaScript may hold keys to other services. */
export const settingsForVisitors = (settings: Settings): Settings => ({
  ...settings,
  customJavaScript: [],
});

type Choices = Pick<Server, "hiddenFigures" | "disks">;

/** Without the figures and disks the Administrator hid, nor where the others are mounted. */
export function reportForVisitors(report: ServerReport, choices: Choices): ServerReport {
  const { figures, history } = report;
  const isShown = (kind: Server["hiddenFigures"][number]) => !choices.hiddenFigures.includes(kind);
  return {
    ...report,
    figures: figures && figuresForVisitors(figures, choices),
    history: history.map(({ readAt, processor, memory, gpus }) => ({
      readAt,
      processor: isShown("processor") ? processor : null,
      memory: isShown("memory") ? memory : null,
      gpus: isShown("gpu") ? gpus : [],
    })),
  };
}

function figuresForVisitors(figures: Figures, { hiddenFigures, disks }: Choices): Figures {
  const { processor, memory, gpus, uptimeInSeconds } = figures;
  const isShown = (kind: Server["hiddenFigures"][number]) => !hiddenFigures.includes(kind);
  const withTemperature = <Part extends { temperatureInCelsius: number | null }>(part: Part) =>
    isShown("temperature") ? part : { ...part, temperatureInCelsius: null };
  const shownDisks = figures.disks.flatMap((disk) => {
    const choice = disks.find(({ id }) => id === disk.id);
    return choice?.isShown === false ? [] : [{ ...disk, name: choice?.name || disk.name }];
  });
  return {
    processor: processor && isShown("processor") ? withTemperature(processor) : null,
    memory: isShown("memory") ? memory : null,
    gpus: isShown("gpu") ? gpus.map(withTemperature) : [],
    disks: isShown("disks") ? shownDisks.map((disk, index) => ({ ...disk, id: `${index}` })) : [],
    uptimeInSeconds: isShown("uptime") ? uptimeInSeconds : null,
  };
}
