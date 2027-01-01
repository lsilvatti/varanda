import {
  type Block,
  blockSchema,
  type FigureKind,
  type Group,
  type Header,
  type HeaderPart,
  type HeaderPartKind,
  type Page,
  pageSchema,
  type Server,
  type Service,
  serviceSchema,
  usualAlmostFullPercent,
  usualFigureChoices,
} from "@varanda/contract";

/** The Block or Service being edited, the Header or a part of it, or what concerns the whole Page. */
export type Selection =
  | { kind: Block["kind"] | "service"; id: string }
  | { kind: "page" }
  | { kind: "header"; part?: HeaderPartKind };

/** Three to a line. */
const initialColumns = 4;

export const newGroup = (): Group => ({
  kind: "group",
  id: newId(),
  name: "",
  columns: initialColumns,
  isCollapsible: false,
  background: null,
  hasNameBackground: true,
  serviceSurface: {},
  services: [],
});

export const newServer = (): Server => ({
  kind: "server",
  id: newId(),
  name: "",
  url: null,
  columns: initialColumns,
  isCollapsible: false,
  surface: {},
  address: "",
  username: "",
  password: { kind: "none" },
  acceptsInvalidCertificate: false,
  figuresShownAs: "meter",
  layout: "grid",
  almostFullPercent: usualAlmostFullPercent,
  figureChoices: usualFigureChoices,
  disks: [],
  adapters: [],
});

export const newService = (): Service => ({
  id: newId(),
  name: "",
  url: "",
  shownAs: "banner",
  size: null,
  surface: {},
  isChecked: true,
  isShortcut: false,
  icon: null,
  hasIconBackground: false,
  checkAddress: null,
  acceptsInvalidCertificate: false,
  integration: null,
});

export const withBlockAdded = (page: Page, block: Block): Page => ({
  ...page,
  blocks: [...page.blocks, block],
});

export const newBlock = (kind: Block["kind"]): Block =>
  kind === "group" ? newGroup() : newServer();

/** Only what both kinds have stays, so this is for a Block with nothing else in it yet. */
export const withBlockKindChanged = (page: Page, id: string, kind: Block["kind"]): Page => ({
  ...page,
  blocks: page.blocks.map((block) => {
    if (block.id !== id || block.kind === kind) return block;
    const { name, columns, isCollapsible } = block;
    return { ...newBlock(kind), id, name, columns, isCollapsible };
  }),
});

export const withGroupChanged = (page: Page, id: string, values: Partial<Group>): Page => ({
  ...page,
  blocks: page.blocks.map((block) =>
    block.id === id && block.kind === "group" ? { ...block, ...values } : block,
  ),
});

export const withServerChanged = (page: Page, id: string, values: Partial<Server>): Page => ({
  ...page,
  blocks: page.blocks.map((block) =>
    block.id === id && block.kind === "server" ? { ...block, ...values } : block,
  ),
});

export const withoutBlock = (page: Page, id: string): Page => ({
  ...page,
  blocks: page.blocks.filter((block) => block.id !== id),
});

export const withServiceAdded = (page: Page, groupId: string, service: Service) =>
  withServices(page, (services, group) =>
    group.id === groupId ? [...services, service] : services,
  );

export const withServiceChanged = (page: Page, id: string, values: Partial<Service>) =>
  withServices(page, (services) =>
    services.map((service) => (service.id === id ? { ...service, ...values } : service)),
  );

export const withoutService = (page: Page, id: string) =>
  withServices(page, (services) => services.filter((service) => service.id !== id));

export const withHeaderChanged = (page: Page, values: Partial<Header>): Page => ({
  ...page,
  header: { ...page.header, ...values },
});

export const withHeaderPartChanged = (
  page: Page,
  kind: HeaderPartKind,
  values: Partial<HeaderPart>,
) =>
  withHeaderChanged(page, {
    parts: page.header.parts.map((part) => (part.kind === kind ? { ...part, ...values } : part)),
  });

export function withHeaderPartMoved(page: Page, kind: HeaderPartKind, to: number) {
  const parts = movedTo(page.header.parts, kind, to);
  return parts ? withHeaderChanged(page, { parts }) : page;
}

export function withFigureMoved(page: Page, serverId: string, kind: FigureKind, to: number) {
  const server = page.blocks.find(({ id }) => id === serverId);
  const figureChoices = server?.kind === "server" && movedTo(server.figureChoices, kind, to);
  return figureChoices ? withServerChanged(page, serverId, { figureChoices }) : page;
}

/** Nothing when it is already there, or there is no such place. */
function movedTo<Item extends { kind: string }>(items: Item[], kind: Item["kind"], to: number) {
  const from = items.findIndex((item) => item.kind === kind);
  const item = items[from];
  if (!item || to === from || !items[to]) return undefined;
  return items.toSpliced(from, 1).toSpliced(to, 0, item);
}

/** What the server accepts, checked on its own so that the field itself can say what is wrong. */
export const isName = (name: string) => serviceSchema.shape.name.safeParse(name).success;
export const isWebAddress = (address: string) => serviceSchema.shape.url.safeParse(address).success;

/**
 * A hidden Check Address that the server would refuse is cleared when saving, so that it cannot block
 * Save without a visible field. The draft keeps it, and checking the Service again brings it back.
 * With an Integration the field stays in sight, as it is where the figures are asked for.
 */
const withoutHiddenCheck = (service: Service): Service =>
  !service.isChecked &&
  !service.integration &&
  service.checkAddress !== null &&
  !isWebAddress(service.checkAddress)
    ? { ...service, checkAddress: null }
    : service;

/** Whether it still lacks something, or has something the server would refuse. */
export const isIncomplete = (service: Service) =>
  !serviceSchema.safeParse(withoutHiddenCheck(service)).success;
export const isBlockIncomplete = (block: Block) =>
  !blockSchema.safeParse(block.kind === "group" ? { ...block, services: [] } : block).success;

/**
 * What saving would send, in the form the server keeps it. A Page it would refuse is compared as it
 * is, so that Save stays available and can lead to what is wrong.
 */
const asSaved = (page: Page) => JSON.stringify(pageSchema.safeParse(page).data ?? page);
export const savesTheSame = (one: Page, other: Page) => asSaved(one) === asSaved(other);

/** The Page as Save sends it: what is hidden does not block it. */
export const pageForSaving = (page: Page): Page => ({
  ...page,
  blocks: page.blocks.map((block) =>
    block.kind === "group" ? { ...block, services: block.services.map(withoutHiddenCheck) } : block,
  ),
});

export function firstIncomplete({ blocks }: Page): Selection | undefined {
  for (const block of blocks) {
    if (isBlockIncomplete(block)) return { kind: block.kind, id: block.id };
    const service = block.kind === "group" && block.services.find(isIncomplete);
    if (service) return { kind: "service", id: service.id };
  }
  return undefined;
}

const withServices = (
  page: Page,
  change: (services: Service[], group: Group) => Service[],
): Page => ({
  ...page,
  blocks: page.blocks.map((block) =>
    block.kind === "group" ? { ...block, services: change(block.services, block) } : block,
  ),
});

/** By hand, because browsers offer `crypto.randomUUID` only over HTTPS, which many homelabs lack. */
export function newId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  // The version and variant that mark an identifier as random.
  const variant = "89ab"[Number(bytes[8]) % 4];
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20)}`;
}
