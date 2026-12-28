import type { Group, Page } from "@varanda/contract";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { arrangePage, updateGroup } from "../api.ts";
import { Button, Icon, Plate } from "../components/index.ts";
import { Grip } from "./grip.tsx";
import { GroupBlock, headingId } from "./group-block.tsx";
import { AddGroupDialog, EditGroupDialog } from "./group-dialog.tsx";
import {
  orderOf,
  withGroupMoved,
  withGroupPlaced,
  withServiceMoved,
  withServicePlaced,
} from "./page-order.ts";
import { ServiceDialog } from "./service-dialog.tsx";
import { ServiceItem } from "./service-item.tsx";
import { type Drag, useDrag } from "./use-drag.ts";
import { usePageChange } from "./use-page.ts";
import { useStatusOf } from "./use-statuses.ts";
import { WidthHandle } from "./width-handle.tsx";

/** What the open dialog is about. Without a Service or a Group, it adds one. */
type Subject =
  { kind: "group"; groupId?: string } | { kind: "service"; groupId: string; serviceId?: string };

type Props = { page: Page; onArrangeError: (error: Error | null) => void };

/** The Page as it looks, with handles on it. Every change is saved at once. */
export function PageEditor({ page, onArrangeError }: Props) {
  const { t } = useTranslation();
  const [subject, setSubject] = useState(() => firstStep(page));
  const [movedId, setMovedId] = useState<string>();
  const [resized, setResized] = useState<Group>();
  const statusOf = useStatusOf();

  const reportError = { onSettled: (_: unknown, error: Error | null) => onArrangeError(error) };
  const arrange = usePageChange(
    (arranged: Page) => arrangePage(orderOf(arranged)),
    (_, arranged) => arranged,
  );
  const resize = usePageChange(
    ({ id, name, columns }: Group) => updateGroup(id, { name, columns }),
    ({ groups, ...page }, updated) => ({
      ...page,
      groups: groups.map((group) => (group.id === updated.id ? updated : group)),
    }),
  );

  function move(id: string, arranged: Page) {
    setMovedId(id);
    arrange.mutate(arranged, reportError);
  }
  const { drag, start } = useDrag(({ kind, id }, place) => {
    if (place.id === id) return;
    const withPlaced = kind === "group" ? withGroupPlaced : withServicePlaced;
    move(id, withPlaced(page, id, place));
  });

  return (
    <>
      <div className="@container/groups">
        <div className="varanda-groups" data-dragging={drag?.dragged.kind}>
          {page.groups.map((saved) => {
            const group = saved.id === resized?.id ? resized : saved;
            const { id, name } = group;
            return (
              <GroupBlock
                key={id}
                group={group}
                {...dragState(id, drag)}
                heading={
                  <div className="varanda-group-tools">
                    <Grip
                      name={name}
                      takesFocus={movedId === id}
                      onGrab={(point) => start({ kind: "group", id, name }, point)}
                      onMove={(offset) => move(id, withGroupMoved(page, id, offset))}
                    />
                    <h2 id={headingId(id)} className="varanda-group-name">
                      {name}
                    </h2>
                    <Button
                      shape="square"
                      variant="quiet"
                      aria-label={t("actions.editNamed", { name })}
                      onClick={() => setSubject({ kind: "group", groupId: id })}
                    >
                      <Icon name="edit" />
                    </Button>
                    <WidthHandle
                      name={name}
                      columns={group.columns}
                      onPreview={(columns) => setResized({ ...group, columns })}
                      onChange={(columns) => {
                        setResized(undefined);
                        if (columns !== saved.columns) {
                          resize.mutate({ ...saved, columns }, reportError);
                        }
                      }}
                    />
                  </div>
                }
              >
                {group.services.map((service) => (
                  <ServiceItem
                    key={service.id}
                    service={service}
                    status={statusOf(service.id)}
                    {...dragState(service.id, drag)}
                  >
                    <button
                      type="button"
                      className="varanda-service-name"
                      aria-label={t("actions.editNamed", { name: service.name })}
                      onClick={() =>
                        setSubject({ kind: "service", groupId: id, serviceId: service.id })
                      }
                    >
                      {service.name}
                    </button>
                    <Grip
                      name={service.name}
                      takesFocus={movedId === service.id}
                      onGrab={(point) =>
                        start({ kind: "service", id: service.id, name: service.name }, point)
                      }
                      onMove={(offset) =>
                        move(service.id, withServiceMoved(page, service.id, offset))
                      }
                    />
                  </ServiceItem>
                ))}
                <li className="varanda-add">
                  <Button
                    aria-label={t("service.addTo", { group: name })}
                    onClick={() => setSubject({ kind: "service", groupId: id })}
                  >
                    <Icon name="add" />
                    {t("service.add")}
                  </Button>
                </li>
              </GroupBlock>
            );
          })}
          <div className="varanda-add">
            <Button onClick={() => setSubject({ kind: "group" })}>
              <Icon name="add" />
              {t("group.add")}
            </Button>
          </div>
        </div>
      </div>
      <Plate id="editor-help" className="text-muted text-sm">
        {t("page.editorHelp")}
      </Plate>
      {drag && (
        <Plate
          aria-hidden="true"
          className="pointer-events-none fixed z-30 font-semibold shadow-lg"
          style={{ left: drag.point.x + 12, top: drag.point.y + 12 }}
        >
          {drag.dragged.name}
        </Plate>
      )}
      {subject && (
        <SubjectDialog page={page} subject={subject} onClose={() => setSubject(undefined)} />
      )}
    </>
  );
}

/** A new Page opens on what it needs first. */
function firstStep({ groups }: Page): Subject | undefined {
  const [firstGroup] = groups;
  if (!firstGroup) return { kind: "group" };
  if (groups.every(({ services }) => services.length === 0)) {
    return { kind: "service", groupId: firstGroup.id };
  }
  return undefined;
}

const dragState = (id: string, drag: Drag | undefined) => ({
  "data-dragged": drag?.dragged.id === id || undefined,
  "data-drop":
    drag?.target?.place.id === id && drag.dragged.id !== id ? drag.target.line : undefined,
});

type DialogProps = { page: Page; subject: Subject; onClose: () => void };

function SubjectDialog({ page, subject, onClose }: DialogProps) {
  const group = page.groups.find(({ id }) => id === subject.groupId);
  if (subject.kind === "group") {
    if (!subject.groupId) return <AddGroupDialog onClose={onClose} />;
    return group && <EditGroupDialog group={group} onClose={onClose} />;
  }
  return (
    <ServiceDialog
      groups={page.groups}
      groupId={subject.groupId}
      service={group?.services.find(({ id }) => id === subject.serviceId)}
      onClose={onClose}
    />
  );
}
