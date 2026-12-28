import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import type {
  Group,
  GroupRequest,
  NewGroupRequest,
  PageOrder,
  PageRequest,
  Service,
  ServiceRequest,
} from "@varanda/contract";
import { RefusedError } from "../errors.ts";
import type { PageChange } from "./ports.ts";

/** Three to a line. */
const initialColumns = 4;

export const addGroup =
  ({ name }: NewGroupRequest): PageChange =>
  ({ width, groups }) => ({
    width,
    groups: [...groups, { id: randomUUID(), name, columns: initialColumns, services: [] }],
  });

export const updateGroup =
  (id: string, values: GroupRequest): PageChange =>
  ({ width, groups }) => ({
    width,
    groups: replaceGroup(groups, { ...findById(groups, id), ...values }),
  });

/** Refuses a Group that still has Services, so they are never lost along with it. */
export const deleteGroup =
  (id: string): PageChange =>
  ({ width, groups }) => {
    if (findById(groups, id).services.length > 0) throw new RefusedError("group-not-empty");
    return { width, groups: groups.filter((group) => group.id !== id) };
  };

export const addService =
  ({ groupId, ...values }: ServiceRequest): PageChange =>
  ({ width, groups }) => ({
    width,
    groups: appendService(groups, groupId, { id: randomUUID(), ...values }),
  });

/** Keeps the Service in place, unless it moves to the end of another Group. */
export const updateService =
  (id: string, { groupId, ...values }: ServiceRequest): PageChange =>
  ({ width, groups }) => {
    const updated: Service = { id, ...values };
    const current = findGroupOf(groups, id);
    if (current.id !== groupId) {
      return { width, groups: appendService(withoutService(groups, id), groupId, updated) };
    }
    const services = current.services.map((service) => (service.id === id ? updated : service));
    return { width, groups: replaceGroup(groups, { ...current, services }) };
  };

export const deleteService =
  (id: string): PageChange =>
  ({ width, groups }) => {
    findGroupOf(groups, id);
    return { width, groups: withoutService(groups, id) };
  };

/** Refuses an arrangement made on an outdated Page, which would lose recent changes. */
export const arrangePage =
  (order: PageOrder): PageChange =>
  ({ width, groups }) => {
    const services = groups.flatMap((group) => group.services);
    const orderedServices = order.groups.flatMap((group) => group.services);
    if (
      !hasSameIds(
        groups,
        order.groups.map(({ id }) => id),
      )
    )
      throw new RefusedError("page-changed");
    if (!hasSameIds(services, orderedServices)) throw new RefusedError("page-changed");

    return {
      width,
      groups: order.groups.map(({ id, services: serviceIds }) => ({
        ...findById(groups, id),
        services: serviceIds.map((serviceId) => findById(services, serviceId)),
      })),
    };
  };

/** Refuses a Page edited from an outdated one, which would lose what changed since. */
export const replacePage =
  ({ before, after }: PageRequest): PageChange =>
  (current) => {
    if (!isDeepStrictEqual(current, before)) throw new RefusedError("page-changed");
    return after;
  };

function findById<Item extends { id: string }>(items: Item[], id: string) {
  const found = items.find((item) => item.id === id);
  if (!found) throw new RefusedError("not-found");
  return found;
}

function findGroupOf(groups: Group[], serviceId: string) {
  const found = groups.find(({ services }) => services.some(({ id }) => id === serviceId));
  if (!found) throw new RefusedError("not-found");
  return found;
}

const replaceGroup = (groups: Group[], updated: Group) =>
  groups.map((group) => (group.id === updated.id ? updated : group));

function appendService(groups: Group[], groupId: string, service: Service) {
  const group = findById(groups, groupId);
  return replaceGroup(groups, { ...group, services: [...group.services, service] });
}

const withoutService = (groups: Group[], serviceId: string) =>
  groups.map((group) => ({
    ...group,
    services: group.services.filter(({ id }) => id !== serviceId),
  }));

const hasSameIds = (items: { id: string }[], ids: string[]) =>
  items.length === ids.length &&
  new Set(items.map(({ id }) => id)).symmetricDifference(new Set(ids)).size === 0;
