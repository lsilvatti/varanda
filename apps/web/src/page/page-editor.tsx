import { groupsOf } from "@varanda/contract";
import { useLayoutEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Button, Icon, Plate } from "../components/index.ts";
import { useSurfaces } from "../surface/use-surfaces.ts";
import { headingId } from "./block-layout.ts";
import { Grip } from "./grip.tsx";
import { GroupBlock } from "./group-block.tsx";
import {
  isBlockIncomplete,
  isIncomplete,
  type Selection,
  withGroupChanged,
} from "./page-changes.ts";
import {
  withBlockMoved,
  withBlockPlaced,
  withServiceMoved,
  withServicePlaced,
} from "./page-order.ts";
import { ServiceItem } from "./service-item.tsx";
import type { DraftPage } from "./use-draft-page.ts";
import { type Drag, useDrag } from "./use-drag.ts";
import { useStatusOf } from "./use-statuses.ts";
import { WidthHandle } from "./width-handle.tsx";

type Props = {
  draft: DraftPage;
  selectedId: string | undefined;
  onSelect: (selection: Selection) => void;
  onAddGroup: () => void;
  onAddService: (groupId: string) => void;
};

/** The Page as it looks, with handles on it. */
export function PageEditor({ draft, selectedId, onSelect, onAddGroup, onAddService }: Props) {
  const { t } = useTranslation();
  const { page, change, settle } = draft;
  const movedId = useRef<string>(undefined);
  const statusOf = useStatusOf();
  const surfaces = useSurfaces();

  // Drawing something in another place loses the focus. Returned once, or it would be taken from
  // whatever is used next.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a changed Page is what draws it anew.
  useLayoutEffect(() => {
    if (!movedId.current) return;
    document.querySelector<HTMLElement>(`[data-id="${movedId.current}"] .varanda-grip`)?.focus();
    movedId.current = undefined;
  }, [page]);

  function move(id: string, moved: Parameters<typeof change>[0]) {
    movedId.current = id;
    change(moved);
  }
  const { drag, start } = useDrag(({ kind, id }, place) => {
    const withPlaced = kind === "group" ? withBlockPlaced : withServicePlaced;
    move(id, (page) => withPlaced(page, id, place));
  });
  const stateOf = (id: string) => ({
    ...dragState(id, drag),
    "data-selected": id === selectedId || undefined,
  });

  return (
    <>
      <div className="@container/groups">
        <div className="varanda-groups" data-dragging={drag?.dragged.kind}>
          {groupsOf(page).map((group) => {
            const { id } = group;
            const name = group.name || t("group.new");
            return (
              <GroupBlock
                key={id}
                group={group}
                surface={surfaces.ofGroup(group)}
                {...stateOf(id)}
                data-incomplete={isBlockIncomplete(group) || undefined}
                heading={
                  <div className="varanda-group-tools">
                    <Grip
                      name={name}
                      onGrab={(point) => start({ kind: "group", id, name }, point)}
                      onMove={(offset) => move(id, (page) => withBlockMoved(page, id, offset))}
                    />
                    <h2 id={headingId(id)} className="varanda-group-name">
                      {name}
                    </h2>
                    <Button
                      shape="square"
                      variant="quiet"
                      aria-label={t("actions.editNamed", { name })}
                      onClick={() => onSelect({ kind: "group", id })}
                    >
                      <Icon name="edit" />
                    </Button>
                    <WidthHandle
                      name={name}
                      columns={group.columns}
                      onChange={(columns) =>
                        change((page) => withGroupChanged(page, id, { columns }), `${id} columns`)
                      }
                      onSettle={settle}
                    />
                  </div>
                }
              >
                {group.services.map((service) => {
                  const { id } = service;
                  const name = service.name || t("service.new");
                  return (
                    <ServiceItem
                      key={id}
                      service={service}
                      status={statusOf(id)}
                      surface={surfaces.ofService(group, service)}
                      {...stateOf(id)}
                      data-incomplete={isIncomplete(service) || undefined}
                    >
                      <button
                        type="button"
                        className="varanda-service-name"
                        aria-label={t("actions.editNamed", { name })}
                        onClick={() => onSelect({ kind: "service", id })}
                      >
                        {name}
                      </button>
                      <Grip
                        name={name}
                        onGrab={(point) => start({ kind: "service", id, name }, point)}
                        onMove={(offset) => move(id, (page) => withServiceMoved(page, id, offset))}
                      />
                    </ServiceItem>
                  );
                })}
                <li className="varanda-add">
                  <Button
                    aria-label={t("service.addTo", { group: name })}
                    onClick={() => onAddService(id)}
                  >
                    <Icon name="add" />
                    {t("service.add")}
                  </Button>
                </li>
              </GroupBlock>
            );
          })}
          <div className="varanda-add">
            <Button onClick={onAddGroup}>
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
    </>
  );
}

const dragState = (id: string, drag: Drag | undefined) => ({
  "data-dragged": drag?.dragged.id === id || undefined,
  "data-drop":
    drag?.target?.place.id === id && drag.dragged.id !== id ? drag.target.line : undefined,
});
