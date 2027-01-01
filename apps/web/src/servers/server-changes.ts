import {
  type FigureChoice,
  type FigureDetail,
  type FigureKind,
  figureKinds,
  figureOptions,
  type Server,
} from "@varanda/contract";

/** A stored password stays with the address it was given for, so another one asks for it again. */
export function withAddress({ address, password }: Server, changed: string): Partial<Server> {
  const isKept = password.kind !== "stored" || originOf(address) === originOf(changed);
  return { address: changed, password: isKept ? password : { kind: "none" } };
}

/** What was chosen for each disk or network adapter. */
export type PartChoices = Server["disks"];

/** Remembers only the disks or adapters something was chosen for. */
export function withPart(
  choices: PartChoices,
  id: string,
  values: Partial<PartChoices[number]>,
): PartChoices {
  const usual = { id, name: "", isShown: true };
  const part = { ...usual, ...choices.find((choice) => choice.id === id), ...values };
  const others = choices.filter((choice) => choice.id !== id);
  return part.isShown && part.name === "" ? others : [...others, part];
}

export const withFigureChoice = (
  choices: FigureChoice[],
  kind: FigureKind,
  values: Partial<FigureChoice>,
) => choices.map((choice) => (choice.kind === kind ? { ...choice, ...values } : choice));

/** What stays hidden, always in the same order, so that the same choices are saved the same way. */
export const withDetail = (
  { kind, hiddenDetails }: Pick<FigureChoice, "kind"> & { hiddenDetails: readonly FigureDetail[] },
  changed: FigureDetail,
  isShown: boolean,
) =>
  figureOptions[kind].details.filter((detail) =>
    detail === changed ? !isShown : hiddenDetails.includes(detail),
  );

/** Whether anything differs from how a new server shows them. */
export const hasFigureChoices = (choices: FigureChoice[]) =>
  choices.some(
    ({ kind, isShown, label, shownAs, hiddenDetails }, index) =>
      kind !== figureKinds[index] ||
      !isShown ||
      label !== "" ||
      shownAs !== null ||
      hiddenDetails.length > 0,
  );

type Connection = Pick<Server, "address" | "username" | "password" | "acceptsInvalidCertificate">;

/** What decides which Glances answers, trimmed as it is sent. */
export const connectionOf = (server: Connection) => ({
  address: server.address.trim(),
  username: server.username.trim(),
  password: server.password,
  acceptsInvalidCertificate: server.acceptsInvalidCertificate,
});

export const isSameConnection = (one: Connection, other: Connection) =>
  JSON.stringify(connectionOf(one)) === JSON.stringify(connectionOf(other));

export const originOf = (address: string) =>
  URL.canParse(address) ? new URL(address).origin : null;
