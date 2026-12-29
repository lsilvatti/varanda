import {
  type Group,
  groupSchema,
  type Header,
  type HeaderPart,
  type HeaderPartKind,
  type Page,
  type Service,
  serviceSchema,
} from "@varanda/contract";

/** The Group or Service being edited, the Header or a part of it, or what concerns the whole Page. */
export type Selection =
  | { kind: "group" | "service"; id: string }
  | { kind: "page" }
  | { kind: "header"; part?: HeaderPartKind };

/** Three to a line. */
const initialColumns = 4;

export const newGroup = (): Group => ({
  id: newId(),
  name: "",
  columns: initialColumns,
  background: null,
  hasNameBackground: true,
  serviceSurface: {},
  services: [],
});

export const newService = (): Service => ({
  id: newId(),
  name: "",
  url: "",
  shownAs: "banner",
  surface: {},
  isChecked: true,
  isShortcut: false,
  icon: null,
  hasIconBackground: false,
  checkAddress: null,
  acceptsInvalidCertificate: false,
});

export const withGroupAdded = (page: Page, group: Group): Page => ({
  ...page,
  groups: [...page.groups, group],
});

export const withGroupChanged = (page: Page, id: string, values: Partial<Group>): Page => ({
  ...page,
  groups: page.groups.map((group) => (group.id === id ? { ...group, ...values } : group)),
});

export const withoutGroup = (page: Page, id: string): Page => ({
  ...page,
  groups: page.groups.filter((group) => group.id !== id),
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
  const { parts } = page.header;
  const from = parts.findIndex((part) => part.kind === kind);
  const part = parts[from];
  if (!part || to === from || !parts[to]) return page;
  return withHeaderChanged(page, { parts: parts.toSpliced(from, 1).toSpliced(to, 0, part) });
}

/** Whether it still lacks something, or has something the server would refuse. */
export const isIncomplete = (service: Service) => !serviceSchema.safeParse(service).success;
export const isGroupIncomplete = (group: Group) =>
  !groupSchema.safeParse({ ...group, services: [] }).success;

export function firstIncomplete({ groups }: Page): Selection | undefined {
  for (const group of groups) {
    if (isGroupIncomplete(group)) return { kind: "group", id: group.id };
    const service = group.services.find(isIncomplete);
    if (service) return { kind: "service", id: service.id };
  }
  return undefined;
}

const withServices = (
  page: Page,
  change: (services: Service[], group: Group) => Service[],
): Page => ({
  ...page,
  groups: page.groups.map((group) => ({ ...group, services: change(group.services, group) })),
});

/** By hand, because browsers offer `crypto.randomUUID` only over HTTPS, which many homelabs lack. */
function newId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  // The version and variant that mark an identifier as random.
  const variant = "89ab"[Number(bytes[8]) % 4];
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20)}`;
}
