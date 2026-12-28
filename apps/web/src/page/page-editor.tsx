import type { Group, Page, Service } from "@varanda/contract";
import { useTranslation } from "react-i18next";
import {
  addGroup,
  addService,
  arrangePage,
  deleteGroup,
  deleteService,
  updateGroup,
  updateService,
} from "../api.ts";
import { Actions, Button, HelpText, Panel } from "../components/index.ts";
import type { Offset } from "../moved.ts";
import { DeleteButton, ErrorMessage } from "../shell/index.ts";
import { GroupForm } from "./group-form.tsx";
import { orderOf, withGroupMoved, withServiceMoved } from "./page-order.ts";
import { ServiceForm } from "./service-form.tsx";
import { usePageChange } from "./use-page.ts";

export function PageEditor({ page }: { page: Page }) {
  const { t } = useTranslation();
  return (
    <>
      {page.groups.map((group) => (
        <GroupEditor key={group.id} page={page} group={group} />
      ))}
      <Panel>
        <GroupForm
          title={t("group.add")}
          submitLabel={t("group.add")}
          isFocused={page.groups.length === 0}
          request={addGroup}
        />
      </Panel>
    </>
  );
}

function GroupEditor({ page, group }: { page: Page; group: Group }) {
  const { t } = useTranslation();
  const { name } = group;
  const arrange = usePageChange(arrangePage);
  const remove = usePageChange(deleteGroup);

  return (
    <Panel aria-label={name}>
      <GroupForm
        title={name}
        submitLabel={t("actions.save")}
        group={group}
        request={(values) => updateGroup(group.id, { ...values, columns: group.columns })}
      />
      <Actions className="justify-start">
        <MoveButtons
          name={name}
          items={page.groups}
          item={group}
          isPending={arrange.isPending}
          onMove={(offset) => arrange.mutate(orderOf(withGroupMoved(page, group.id, offset)))}
        />
        <Button
          disabled={group.services.length > 0 || remove.isPending}
          onClick={() => remove.mutate(group.id)}
        >
          {t("actions.delete", { name })}
        </Button>
      </Actions>
      {group.services.length > 0 && <HelpText>{t("group.deleteHelp")}</HelpText>}
      <ErrorMessage error={arrange.error ?? remove.error} />
      {group.services.map((service) => (
        <ServiceEditor key={service.id} page={page} group={group} service={service} />
      ))}
      <div className="border-line border-t pt-5">
        <ServiceForm
          title={t("service.addTo", { group: name })}
          submitLabel={t("service.add")}
          groups={page.groups}
          groupId={group.id}
          request={addService}
        />
      </div>
    </Panel>
  );
}

function ServiceEditor({ page, group, service }: { page: Page; group: Group; service: Service }) {
  const { t } = useTranslation();
  const { name } = service;
  const arrange = usePageChange(arrangePage);
  const remove = usePageChange(deleteService);

  return (
    <div className="flex flex-col gap-4 border-line border-t pt-5">
      <ServiceForm
        title={name}
        submitLabel={t("actions.save")}
        groups={page.groups}
        groupId={group.id}
        service={service}
        request={(values) => updateService(service.id, values)}
      />
      <Actions className="justify-start">
        <MoveButtons
          name={name}
          items={group.services}
          item={service}
          isPending={arrange.isPending}
          onMove={(offset) => arrange.mutate(orderOf(withServiceMoved(page, service.id, offset)))}
        />
        <DeleteButton
          name={name}
          disabled={remove.isPending}
          onDelete={() => remove.mutate(service.id)}
        />
      </Actions>
      <ErrorMessage error={arrange.error ?? remove.error} />
    </div>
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
      <Button disabled={isPending || item === items.at(0)} onClick={() => onMove(-1)}>
        {t("actions.moveUp", { name })}
      </Button>
      <Button disabled={isPending || item === items.at(-1)} onClick={() => onMove(1)}>
        {t("actions.moveDown", { name })}
      </Button>
    </>
  );
}
