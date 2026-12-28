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
import { DeleteButton } from "../delete-button.tsx";
import { ErrorMessage } from "../error-message.tsx";
import type { Offset } from "../moved.ts";
import { GroupForm } from "./group-form.tsx";
import { withGroupMoved, withServiceMoved } from "./page-order.ts";
import { ServiceForm } from "./service-form.tsx";
import { usePageChange } from "./use-page.ts";

const panelStyle = "varanda-panel flex flex-col gap-4 rounded-2xl bg-panel p-5";
const actionsStyle = "flex flex-wrap gap-2 [&>button]:border [&>button]:border-control";

export function PageEditor({ page }: { page: Page }) {
  const { t } = useTranslation();
  return (
    <>
      {page.groups.map((group) => (
        <GroupEditor key={group.id} page={page} group={group} />
      ))}
      <div className={panelStyle}>
        <GroupForm
          title={t("group.add")}
          submitLabel={t("group.add")}
          isFocused={page.groups.length === 0}
          request={addGroup}
        />
      </div>
    </>
  );
}

function GroupEditor({ page, group }: { page: Page; group: Group }) {
  const { t } = useTranslation();
  const { name } = group;
  const arrange = usePageChange(arrangePage);
  const remove = usePageChange(deleteGroup);

  return (
    <section aria-label={name} className={panelStyle}>
      <GroupForm
        title={name}
        submitLabel={t("actions.save")}
        group={group}
        request={(values) => renameGroup(group.id, values)}
      />
      <div className={actionsStyle}>
        <MoveButtons
          name={name}
          items={page.groups}
          item={group}
          isPending={arrange.isPending}
          onMove={(offset) => arrange.mutate(withGroupMoved(page, group.id, offset))}
        />
        <button
          type="button"
          disabled={group.services.length > 0 || remove.isPending}
          onClick={() => remove.mutate(group.id)}
        >
          {t("actions.delete", { name })}
        </button>
      </div>
      {group.services.length > 0 && (
        <small className="text-muted text-sm">{t("group.deleteHelp")}</small>
      )}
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
    </section>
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
      <div className={actionsStyle}>
        <MoveButtons
          name={name}
          items={group.services}
          item={service}
          isPending={arrange.isPending}
          onMove={(offset) => arrange.mutate(withServiceMoved(page, service.id, offset))}
        />
        <DeleteButton
          name={name}
          disabled={remove.isPending}
          onDelete={() => remove.mutate(service.id)}
        />
      </div>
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
      <button type="button" disabled={isPending || item === items.at(0)} onClick={() => onMove(-1)}>
        {t("actions.moveUp", { name })}
      </button>
      <button type="button" disabled={isPending || item === items.at(-1)} onClick={() => onMove(1)}>
        {t("actions.moveDown", { name })}
      </button>
    </>
  );
}
