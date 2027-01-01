import {
  type Block,
  type FigureKind,
  groupsOf,
  type HeaderPartKind,
  type Page,
} from "@varanda/contract";
import { useEffect, useId, useLayoutEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { Button, Icon, LinkButton } from "../components/index.ts";
import { useAutomaticIcons } from "../icons/use-automatic-icons.ts";
import { chosenIntegration } from "../integrations/service-connection.ts";
import { ServerFields } from "../servers/server-fields.tsx";
import { HistoryButtons, LeaveGuard, Screen, TitleBar } from "../shell/index.ts";
import {
  BlockCatalogDialog,
  type CatalogRequest,
  type CatalogResult,
} from "./block-catalog-dialog.tsx";
import { DeletedStatus, type Deletion } from "./deleted-status.tsx";
import { GroupFields, PageFields, ServiceFields } from "./editor-fields.tsx";
import { EditorPanel } from "./editor-panel.tsx";
import { focusGrip } from "./grip.tsx";
import { HeaderFields, HeaderPartFields } from "./header-fields.tsx";
import { HeaderPreview } from "./header-preview.tsx";
import type { Moves } from "./move-buttons.tsx";
import {
  firstIncomplete,
  isBlockIncomplete,
  isIncomplete,
  newGroup,
  newServer,
  newService,
  pageForSaving,
  type Selection,
  withBlockAdded,
  withFigureMoved,
  withGroupChanged,
  withHeaderChanged,
  withHeaderPartChanged,
  withHeaderPartMoved,
  withoutBlock,
  withoutService,
  withServerChanged,
  withServiceAdded,
  withServiceChanged,
} from "./page-changes.ts";
import { PageEditor } from "./page-editor.tsx";
import { placeOf, withBlockMoved, withServiceMoved, withServicePlaced } from "./page-order.ts";
import { usePageWidthPreview } from "./page-width.ts";
import { type DraftPage, useDraftPage } from "./use-draft-page.ts";
import { usePageSave } from "./use-page.ts";

type Props = {
  page: Page;
  /** What to start by adding to an empty Page. */
  adding?: FirstStep;
};

/** A Server, or whatever a first Service needs next. */
export type FirstStep = "server" | "service";

export function EditorScreen({ page: saved, adding }: Props) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [first] = useState(() => adding && withFirstStep(saved, adding));
  const draft = useDraftPage(saved, first?.page);
  const { page, before, isChanged, undo, redo, step } = draft;
  const [selection, setSelection] = useState<Selection | undefined>(first?.selection);
  const [newId, setNewId] = useState(first?.selection.id);
  const [opensPanel, setOpensPanel] = useState(true);
  const [complaints, setComplaints] = useState(0);
  const [catalog, setCatalog] = useState<CatalogRequest>();
  const save = usePageSave();
  const [announcement, setAnnouncement] = useState({ text: "", count: 0 });
  /** With the Page as it left it. Only while that is current does Undo take back the deletion. */
  const [deletion, setDeletion] = useState<Deletion & { page: Page }>();
  usePageWidthPreview(page.width);
  useAutomaticIcons(draft);

  const { isSuccess } = save;
  // Afterwards, when the changes no longer count as unsaved.
  useEffect(() => {
    if (isSuccess) navigate("/", { replace: true, viewTransition: true });
  }, [isSuccess, navigate]);

  // Drawn again means taken back. After any other change there is nothing to find.
  useLayoutEffect(() => {
    if (!deletion || page === deletion.page) return;
    setDeletion(undefined);
    // Only when the focus was on what offered that, which is now gone.
    if (document.activeElement?.matches("body, main")) focusGrip(deletion.id);
  }, [page, deletion]);

  // Counted, so that the same words are read again after an undone move.
  const announce = (text: string) => setAnnouncement(({ count }) => ({ text, count: count + 1 }));
  function announceMove(moved: Page, id: string) {
    const found = placeOf(moved, id);
    if (!found) return;
    const { place, group } = found;
    const isService = group !== undefined;
    const name = found.name || t(isService ? "service.new" : `${kindOf(moved, id)}.new`);
    announce(
      isService
        ? t("page.movedInGroup", { name, place, group: group || t("group.new") })
        : t("page.moved", { name, place }),
    );
  }
  function announcePartMove(moved: Page, kind: HeaderPartKind) {
    const place = moved.header.parts.findIndex((part) => part.kind === kind) + 1;
    announce(t("page.moved", { name: t(`header.parts.${kind}`), place }));
  }
  const announceFigureMove = (kind: FigureKind, to: number) =>
    announce(t("page.moved", { name: t(`server.kinds.${kind}`), place: to + 1 }));
  function select(next: Selection | undefined) {
    setSelection(next);
    setOpensPanel(!selection);
    setNewId(undefined);
    setComplaints(0);
  }
  function add(id: string, kind: Block["kind"] | "service", change: (page: Page) => Page) {
    draft.change(change);
    select({ kind, id });
    setNewId(id);
  }
  function completeCatalog(result: CatalogResult) {
    setCatalog(undefined);
    if (result.kind === "group") {
      add(result.group.id, "group", (current) => withBlockAdded(current, result.group));
      return;
    }
    if (result.kind === "server") {
      add(result.server.id, "server", (current) => withBlockAdded(current, result.server));
      return;
    }
    if (result.kind === "service") {
      add(result.service.id, "service", (current) =>
        result.newGroup
          ? withBlockAdded(current, { ...result.newGroup, services: [result.service] })
          : withServiceAdded(current, result.groupId, result.service),
      );
      return;
    }
    if (result.kind === "swap") {
      const currentService = groupsOf(page)
        .flatMap(({ services }) => services)
        .find(({ id }) => id === result.serviceId);
      if (!currentService) return;
      const savedService = groupsOf(before)
        .flatMap(({ services }) => services)
        .find(({ id }) => id === result.serviceId);
      const nextIntegration = result.integration
        ? chosenIntegration(
            currentService,
            savedService,
            result.integration.id,
            result.integration.definition,
          )
        : null;
      draft.change(
        (current) =>
          withServiceChanged(current, result.serviceId, { integration: nextIntegration }),
        `${result.serviceId} integration`,
      );
    }
  }
  const complain = () => setComplaints((count) => count + 1);
  function remove({ id, name }: Deletion, without: (page: Page, id: string) => Page) {
    const next = without(page, id);
    draft.change(() => next);
    select(undefined);
    setDeletion({ id, name, page: next });
  }
  function submit() {
    const incomplete = firstIncomplete(page);
    if (!incomplete) return save.mutate({ before, after: pageForSaving(page) });
    if (keyOf(incomplete) !== keyOf(selection)) select(incomplete);
    complain();
  }

  return (
    <Screen
      name="editor"
      hasUnsavedChanges={isChanged}
      error={save.error}
      top={{
        bar: (
          <TitleBar
            title={t("page.editing")}
            tools={
              <>
                <HistoryButtons undo={undo} redo={redo} step={step} />
                <Button
                  variant="quiet"
                  aria-label={t("header.title")}
                  title={t("header.title")}
                  aria-pressed={selection?.kind === "header"}
                  onClick={() =>
                    select(selection?.kind === "header" ? undefined : { kind: "header" })
                  }
                >
                  <Icon name="header" />
                  <span>{t("header.title")}</span>
                </Button>
                <Button
                  variant="quiet"
                  aria-label={t("page.width")}
                  title={t("page.width")}
                  aria-pressed={selection?.kind === "page"}
                  onClick={() => select(selection?.kind === "page" ? undefined : { kind: "page" })}
                >
                  <Icon name="width" />
                  <span>{t("page.width")}</span>
                </Button>
              </>
            }
          >
            <LinkButton to="/" replace viewTransition>
              {t("actions.cancel")}
            </LinkButton>
            <Button
              variant="primary"
              disabled={save.isPending || !isChanged}
              aria-busy={save.isPending || undefined}
              onClick={submit}
            >
              {save.isPending ? t("actions.saving") : t("actions.save")}
            </Button>
          </TitleBar>
        ),
      }}
      belowTop={
        selection?.kind === "header" && (
          <HeaderPreview
            page={page}
            selected={selection.part}
            onSelect={(part) => select({ kind: "header", part })}
          />
        )
      }
    >
      <LeaveGuard isChanged={isChanged && !isSuccess} />
      <PageEditor
        draft={draft}
        selectedId={selection && "id" in selection ? selection.id : undefined}
        onSelect={select}
        onMoved={announceMove}
        onAddBlock={() => setCatalog({ mode: "block" })}
        onAddService={(groupId) => setCatalog({ mode: "service", groupId })}
      />
      {selection && (
        <SelectionPanel
          key={keyOf(selection)}
          draft={draft}
          selection={selection}
          isNew={"id" in selection && selection.id === newId}
          opens={opensPanel}
          complaints={complaints}
          onComplain={complain}
          onSelect={select}
          onClose={() => select(undefined)}
          onMoved={announceMove}
          onPartMoved={announcePartMove}
          onFigureMoved={announceFigureMove}
          onChooseIntegration={(serviceId, currentIntegrationId) =>
            setCatalog({ mode: "swap", serviceId, currentIntegrationId })
          }
          onDelete={remove}
        />
      )}
      {catalog && (
        <BlockCatalogDialog
          request={catalog}
          groups={groupsOf(page)}
          onComplete={completeCatalog}
          onClose={() => setCatalog(undefined)}
        />
      )}
      <DeletedStatus
        deletion={deletion?.page === page ? deletion : undefined}
        onUndo={() => undo?.()}
        onExpire={() => setDeletion(undefined)}
      />
      {/* Apart from the one of Undo and Redo, so that a move and a step do not replace each other. */}
      <p role="status" className="sr-only">
        {announcement.text && <span key={announcement.count}>{announcement.text}</span>}
      </p>
    </Screen>
  );
}

const kindOf = (page: Page, id: string) =>
  page.blocks.find((block) => block.id === id)?.kind ?? "group";

const keyOf = (selection: Selection | undefined) =>
  selection &&
  ("id" in selection
    ? selection.id
    : [selection.kind, "part" in selection && selection.part].join());

type PanelProps = {
  draft: DraftPage;
  selection: Selection;
  isNew: boolean;
  opens: boolean;
  complaints: number;
  onComplain: () => void;
  onSelect: (selection: Selection) => void;
  onClose: () => void;
  onMoved: (moved: Page, id: string) => void;
  onPartMoved: (moved: Page, kind: HeaderPartKind) => void;
  onFigureMoved: (kind: FigureKind, to: number) => void;
  onChooseIntegration: (serviceId: string, currentIntegrationId: string | null) => void;
  onDelete: (deletion: Deletion, without: (page: Page, id: string) => Page) => void;
};

/** Nothing when what was selected no longer exists, as after undoing its creation. */
function SelectionPanel(props: PanelProps) {
  const { draft, selection, isNew, opens, complaints } = props;
  const {
    onComplain,
    onSelect,
    onClose,
    onMoved,
    onPartMoved,
    onFigureMoved,
    onChooseIntegration,
    onDelete,
  } = props;
  const { t } = useTranslation();
  const groupDeleteHelpId = useId();
  const { page, change, settle } = draft;
  const panel = { complaints, onComplain, startsInField: isNew, opens, onSettle: settle, onClose };

  if (selection.kind === "page") {
    return (
      <EditorPanel {...panel} title={t("page.title")}>
        <PageFields page={page} onChange={(width) => change((page) => ({ ...page, width }))} />
      </EditorPanel>
    );
  }

  if (selection.kind === "header") {
    const part = page.header.parts.find(({ kind }) => kind === selection.part);
    const changePart = (
      kind: HeaderPartKind,
      values: Parameters<typeof withHeaderPartChanged>[2],
      action: string,
    ) => change((page) => withHeaderPartChanged(page, kind, values), `${kind} ${action}`);
    if (part) {
      const { kind } = part;
      return (
        <EditorPanel {...panel} title={t(`header.parts.${kind}`)}>
          <HeaderPartFields
            page={page}
            part={part}
            onChange={(values, action) => changePart(kind, values, action)}
            onChangeWeather={(values, action) =>
              change(
                (page) =>
                  withHeaderChanged(page, { weather: { ...page.header.weather, ...values } }),
                `weather ${action}`,
              )
            }
            onChooseShortcut={(id, isShortcut) =>
              change((page) => withServiceChanged(page, id, { isShortcut }))
            }
            onBack={() => onSelect({ kind: "header" })}
          />
        </EditorPanel>
      );
    }
    return (
      <EditorPanel {...panel} title={t("header.title")}>
        <HeaderFields
          header={page.header}
          onChange={(values, action) =>
            change((page) => withHeaderChanged(page, values), `header ${action}`)
          }
          onChangePart={changePart}
          // Without an action, so that each move is undone by itself.
          onMovePart={(kind, to) => {
            const moved = withHeaderPartMoved(page, kind, to);
            change(() => moved);
            if (moved !== page) onPartMoved(moved, kind);
          }}
          onDragPart={(kind, to) =>
            change((page) => withHeaderPartMoved(page, kind, to), `move ${kind}`)
          }
          onSelectPart={(part) => onSelect({ kind: "header", part })}
        />
      </EditorPanel>
    );
  }

  const { id } = selection;
  const movesWith = (withMoved: typeof withBlockMoved): Moves => ({
    canMove: (offset) => withMoved(page, id, offset) !== page,
    onMove: (offset) => {
      const moved = withMoved(page, id, offset);
      change(() => moved);
      if (moved !== page) onMoved(moved, id);
    },
  });
  if (selection.kind !== "service") {
    const block = page.blocks.find((block) => block.id === id);
    if (!block) return null;
    const name = block.name || t(`${block.kind}.new`);
    const isGroup = block.kind === "group";
    const hasServices = isGroup && block.services.length > 0;
    const removeBlock = () => onDelete({ id, name }, withoutBlock);
    return (
      <EditorPanel
        {...panel}
        subjectId={id}
        isIncomplete={isBlockIncomplete(block)}
        // Not only the name, which the Block's own heading already is.
        title={t("actions.editNamed", { name })}
        footer={
          <>
            <Button
              variant="subtle-danger"
              disabled={hasServices}
              aria-describedby={hasServices ? groupDeleteHelpId : undefined}
              onClick={removeBlock}
            >
              {t(isGroup ? "group.delete" : "server.delete")}
            </Button>
            <Button type="submit" variant="primary">
              {t("actions.done")}
            </Button>
          </>
        }
      >
        {isGroup ? (
          <GroupFields
            moves={movesWith(withBlockMoved)}
            group={block}
            deleteHelpId={groupDeleteHelpId}
            onChange={(values, action) =>
              change((page) => withGroupChanged(page, id, values), `${id} ${action}`)
            }
          />
        ) : (
          <ServerFields
            moves={movesWith(withBlockMoved)}
            server={block}
            onChange={(values, action) =>
              change((page) => withServerChanged(page, id, values), `${id} ${action}`)
            }
            // Without an action, so that each move is undone by itself.
            onMoveFigure={(kind, to) => {
              const moved = withFigureMoved(page, id, kind, to);
              change(() => moved);
              if (moved !== page) onFigureMoved(kind, to);
            }}
            onDragFigure={(kind, to) =>
              change((page) => withFigureMoved(page, id, kind, to), `${id} move ${kind}`)
            }
          />
        )}
      </EditorPanel>
    );
  }

  const group = groupsOf(page).find(({ services }) =>
    services.some((service) => service.id === id),
  );
  const service = group?.services.find((service) => service.id === id);
  if (!group || !service) return null;
  const name = service.name || t("service.new");
  return (
    <EditorPanel
      {...panel}
      subjectId={id}
      isIncomplete={isIncomplete(service)}
      title={name}
      footer={
        <>
          <Button variant="subtle-danger" onClick={() => onDelete({ id, name }, withoutService)}>
            {t("service.delete")}
          </Button>
          <Button type="submit" variant="primary">
            {t("actions.done")}
          </Button>
        </>
      }
    >
      <ServiceFields
        service={service}
        saved={groupsOf(draft.before)
          .flatMap(({ services }) => services)
          .find((service) => service.id === id)}
        groups={groupsOf(page)}
        group={group}
        onChange={(values, action) =>
          change((page) => withServiceChanged(page, id, values), `${id} ${action}`)
        }
        moves={movesWith(withServiceMoved)}
        onChooseGroup={(groupId) =>
          change((page) => withServicePlaced(page, id, { id: groupId, side: "end" }))
        }
        onChooseIntegration={() =>
          onChooseIntegration(id, service.integration?.integrationId ?? null)
        }
      />
    </EditorPanel>
  );
}

/** A Server, the first Group, or the first Service when there is already a Group for it. */
function withFirstStep(page: Page, adding: FirstStep) {
  if (adding === "server") {
    const server = newServer();
    return {
      page: withBlockAdded(page, server),
      selection: { kind: "server", id: server.id },
    } as const;
  }
  const groups = groupsOf(page);
  const [firstGroup] = groups;
  if (!firstGroup) {
    const group = newGroup();
    return {
      page: withBlockAdded(page, group),
      selection: { kind: "group", id: group.id },
    } as const;
  }
  if (groups.some(({ services }) => services.length > 0)) return undefined;
  const service = newService();
  return {
    page: withServiceAdded(page, firstGroup.id, service),
    selection: { kind: "service", id: service.id },
  } as const;
}
