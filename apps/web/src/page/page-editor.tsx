import { type Block, groupsOf, type Page, type Server } from "@varanda/contract";
import { type CSSProperties, useLayoutEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Button, classes, Disclosure, Icon, Plate } from "../components/index.ts";
import { isSavedConnection } from "../integrations/service-connection.ts";
import { ServerBlock } from "../servers/server-block.tsx";
import { isSameConnection } from "../servers/server-changes.ts";
import { useSurfaces } from "../surface/use-surfaces.ts";
import { headingId } from "./block-layout.ts";
import { focusGrip, Grip } from "./grip.tsx";
import { GroupBlock } from "./group-block.tsx";
import {
  isBlockIncomplete,
  isIncomplete,
  type Selection,
  withGroupChanged,
  withServerChanged,
} from "./page-changes.ts";
import {
  withBlockMoved,
  withBlockPlaced,
  withServiceMoved,
  withServicePlaced,
} from "./page-order.ts";
import { ServiceItem } from "./service-item.tsx";
import { SlidingBlocks } from "./sliding-blocks.tsx";
import type { DraftPage } from "./use-draft-page.ts";
import { type Drag, useDrag } from "./use-drag.ts";
import { useServiceGrid } from "./use-service-grid.ts";
import { useStatusOf } from "./use-statuses.ts";
import { WidthHandle } from "./width-handle.tsx";

type Props = {
  draft: DraftPage;
  selectedId: string | undefined;
  onSelect: (selection: Selection) => void;
  /** With the arrow keys. Whoever drags sees where it goes. */
  onMoved: (moved: Page, id: string) => void;
  onAddBlock: () => void;
  onAddService: (groupId: string) => void;
};

/** The Page as it looks, with handles on it. */
export function PageEditor(props: Props) {
  const { draft, selectedId, onSelect, onMoved, onAddBlock, onAddService } = props;
  const { t } = useTranslation();
  const { before, page, change, settle } = draft;
  const movedId = useRef<string>(undefined);
  const statusOf = useStatusOf();
  const surfaces = useSurfaces();
  const placed = useServiceGrid(page);
  const savedServices = new Map(
    groupsOf(before).flatMap(({ services }) => services.map((service) => [service.id, service])),
  );

  // Drawing something in another place loses the focus. Returned once, or it would be taken from
  // whatever is used next.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a changed Page is what draws it anew.
  useLayoutEffect(() => {
    if (!movedId.current) return;
    focusGrip(movedId.current);
    movedId.current = undefined;
  }, [page]);

  function move(id: string, moved: Parameters<typeof change>[0]) {
    movedId.current = id;
    change(moved);
  }
  function moveWithKeys(id: string, moved: (page: Page) => Page) {
    const next = moved(page);
    move(id, moved);
    if (next !== page) onMoved(next, id);
  }
  const { drag, start } = useDrag(({ kind, id }, place) => {
    const withPlaced = kind === "block" ? withBlockPlaced : withServicePlaced;
    move(id, (page) => withPlaced(page, id, place));
  });
  const stateOf = (id: string) => ({
    ...dragState(id, drag),
    "data-selected": id === selectedId || undefined,
  });

  /** The name of a Block, with everything that changes it. */
  function toolsOf({ kind, id, columns }: Block, name: string, nameSurface?: CSSProperties) {
    const isGroup = kind === "group";
    const withChanged = isGroup ? withGroupChanged : withServerChanged;
    return (
      <div
        style={isGroup ? nameSurface : undefined}
        className={classes(
          isGroup ? "varanda-group-tools" : "varanda-server-tools",
          isGroup && nameSurface && "varanda-surface",
        )}
      >
        <Grip
          name={name}
          onGrab={(point) => start({ kind: "block", id, name }, point)}
          onMove={(offset) => moveWithKeys(id, (page) => withBlockMoved(page, id, offset))}
        />
        <h3 id={headingId(id)} className={isGroup ? "varanda-group-name" : "varanda-server-name"}>
          <button
            type="button"
            className="varanda-block-title"
            onClick={() => onSelect({ kind, id })}
          >
            {name}
          </button>
        </h3>
        <Button
          shape="square"
          variant="quiet"
          aria-label={t("actions.editNamed", { name })}
          onClick={() => onSelect({ kind, id })}
        >
          <Icon name="edit" />
        </Button>
        <WidthHandle
          name={name}
          columns={columns}
          onChange={(columns) =>
            change((page) => withChanged(page, id, { columns }), `${id} columns`)
          }
          onSettle={settle}
        />
      </div>
    );
  }

  return (
    <>
      <div className="@container/groups">
        <Disclosure label={t("page.editorTips")} className="varanda-editor-tips">
          <p>
            {t("page.editorHelp")}{" "}
            <span className="varanda-editor-tips-edge">{t("page.editorEdgeHelp")}</span>
          </p>
        </Disclosure>
        <SlidingBlocks page={page} data-dragging={drag?.dragged.kind}>
          {page.blocks.map((block) => {
            const { id } = block;
            const name = block.name || t(`${block.kind}.new`);
            const common = {
              ...stateOf(id),
              "data-incomplete": isBlockIncomplete(block) || undefined,
              heading: toolsOf(block, name),
            };
            if (block.kind === "server") {
              return (
                <ServerBlock
                  key={id}
                  server={block}
                  surface={surfaces.ofServer(block)}
                  isSaved={isSavedAs(before, block)}
                  {...common}
                />
              );
            }
            const group = block;
            const groupSurface = surfaces.ofGroup(group);
            return (
              <GroupBlock
                key={id}
                group={group}
                surface={groupSurface}
                {...common}
                heading={toolsOf(block, name, groupSurface.nameSurface)}
              >
                {placed(group).map(({ service, size, place }) => {
                  const { id } = service;
                  const name = service.name || t("service.new");
                  return (
                    <ServiceItem
                      key={id}
                      service={service}
                      status={statusOf(id)}
                      isSaved={isSavedConnection(service, savedServices.get(id))}
                      surface={surfaces.ofService(group, service)}
                      size={size}
                      place={place}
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
                        onMove={(offset) =>
                          moveWithKeys(id, (page) => withServiceMoved(page, id, offset))
                        }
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
            <Button onClick={onAddBlock}>
              <Icon name="add" />
              {t("block.add")}
            </Button>
          </div>
        </SlidingBlocks>
      </div>
      {/* What describes the grips, also while the tips are closed. */}
      <p id="editor-help" hidden>
        {t("page.editorHelp")}
      </p>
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

/** Whether Varanda has this Server with this connection, and so can ask it for its Figures. */
const isSavedAs = (before: Page, server: Server) =>
  before.blocks.some(
    (saved) => saved.id === server.id && saved.kind === "server" && isSameConnection(saved, server),
  );

const dragState = (id: string, drag: Drag | undefined) => ({
  "data-dragged": drag?.dragged.id === id || undefined,
  "data-drop":
    drag?.target?.place.id === id && drag.dragged.id !== id ? drag.target.line : undefined,
});
