import type { Group, Page, Service } from "@varanda/contract";
import { useTranslation } from "react-i18next";
import {
  addGroup,
  addService,
  arrangePage,
  deleteGroup,
  deleteService,
  renameGroup,
  updateService,
} from "../api.ts";
import { ErrorMessage } from "../error-message.tsx";
import { GroupForm } from "./group-form.tsx";
import { type Offset, withGroupMoved, withServiceMoved } from "./page-order.ts";
import { ServiceForm } from "./service-form.tsx";
import { usePageChange } from "./use-page.ts";

export function PageEditor({ page }: { page: Page }) {
  const { t } = useTranslation();
  return (
    <>
      {page.groups.map((group) => (
        <GroupEditor key={group.id} page={page} group={group} />
      ))}
      <GroupForm title={t("group.add")} submitLabel={t("group.add")} request={addGroup} />
    </>
  );
}

function GroupEditor({ page, group }: { page: Page; group: Group }) {
  const { t } = useTranslation();
  const { name } = group;
  const arrange = usePageChange(arrangePage);
  const remove = usePageChange(deleteGroup);

  return (
    <section aria-label={name}>
      <GroupForm
        title={name}
        submitLabel={t("actions.save")}
        group={group}
        request={(values) => renameGroup(group.id, values)}
      />
      <MoveButtons
        name={name}
        items={page.groups}
        item={group}
        isPending={arrange.isPending}
        onMove={(offset) => arrange.mutate(withGroupMoved(page, group.id, offset))}
      />{" "}
      <button
        type="button"
        disabled={group.services.length > 0 || remove.isPending}
        onClick={() => remove.mutate(group.id)}
      >
        {t("actions.delete", { name })}
      </button>
      {group.services.length > 0 && <small> {t("group.deleteHelp")}</small>}
      <ErrorMessage error={arrange.error ?? remove.error} />
      {group.services.map((service) => (
        <ServiceEditor key={service.id} page={page} group={group} service={service} />
      ))}
      <ServiceForm
        title={t("service.addTo", { group: name })}
        submitLabel={t("service.add")}
        groups={page.groups}
        groupId={group.id}
        request={addService}
      />
    </section>
  );
}

function ServiceEditor({ page, group, service }: { page: Page; group: Group; service: Service }) {
  const { t } = useTranslation();
  const { name } = service;
  const arrange = usePageChange(arrangePage);
  const remove = usePageChange(deleteService);

  return (
    <>
      <ServiceForm
        title={name}
        submitLabel={t("actions.save")}
        groups={page.groups}
        groupId={group.id}
        service={service}
        request={(values) => updateService(service.id, values)}
      />
      <MoveButtons
        name={name}
        items={group.services}
        item={service}
        isPending={arrange.isPending}
        onMove={(offset) => arrange.mutate(withServiceMoved(page, service.id, offset))}
      />{" "}
      <button
        type="button"
        disabled={remove.isPending}
        onClick={() => {
          if (window.confirm(t("service.confirmDelete", { name }))) remove.mutate(service.id);
        }}
      >
        {t("actions.delete", { name })}
      </button>
      <ErrorMessage error={arrange.error ?? remove.error} />
    </>
  );
}

type MoveButtonsProps<Item> = {
  name: string;
  items: Item[];
  item: Item;
  isPending: boolean;
  onMove: (offset: Offset) => void;
};

function MoveButtons<Item>({ name, items, item, isPending, onMove }: MoveButtonsProps<Item>) {
  const { t } = useTranslation();
  return (
    <>
      <button type="button" disabled={isPending || item === items.at(0)} onClick={() => onMove(-1)}>
        {t("actions.moveUp", { name })}
      </button>{" "}
      <button type="button" disabled={isPending || item === items.at(-1)} onClick={() => onMove(1)}>
        {t("actions.moveDown", { name })}
      </button>
    </>
  );
}
