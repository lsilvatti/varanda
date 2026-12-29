import { type Block, groupsOf, type HeaderPartKind, type Page } from "@varanda/contract";
import { useEffect, useLayoutEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { Button, Icon, LinkButton } from "../components/index.ts";
import { useAutomaticIcons } from "../icons/use-automatic-icons.ts";
import { ServerFields } from "../servers/server-fields.tsx";
import { LeaveGuard, Screen, TitleBar } from "../shell/index.ts";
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
  const [complaints, setComplaints] = useState(0);
  const save = usePageSave();
  const [announcement, setAnnouncement] = useState({ text: "", count: 0 });
  /** With the Page as it left it. Only while that is current does Undo take back the deletion. */
  const [deletion, setDeletion] = useState<Deletion & { page: Page }>();
  usePageWidthPreview(page.width);
  useAutomaticIcons(draft);

  const { isSuccess } = save;
  // Afterwards, when the changes no longer count as unsaved.
  useEffect(() => {
    if (isSuccess) navigate("/", { replace: true });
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
  function select(next: Selection | undefined) {
    setSelection(next);
    setNewId(undefined);
    setComplaints(0);
  }
  function add(id: string, kind: Block["kind"] | "service", change: (page: Page) => Page) {
    draft.change(change);
    select({ kind, id });
    setNewId(id);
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
                <Button
                  shape="square"
                  variant="quiet"
                  aria-label={t("actions.undo")}
                  title={t("actions.undo")}
                  disabled={!undo}
                  onClick={undo}
                >
                  <Icon name="undo" />
                </Button>
                <Button
                  shape="square"
                  variant="quiet"
                  aria-label={t("actions.redo")}
                  title={t("actions.redo")}
                  disabled={!redo}
                  onClick={redo}
                >
                  <Icon name="redo" />
                </Button>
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
            <LinkButton to="/" replace>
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
        onAddBlock={(kind) => {
          const block = kind === "group" ? newGroup() : newServer();
          add(block.id, kind, (page) => withBlockAdded(page, block));
        }}
        onAddService={(groupId) => {
          const service = newService();
          add(service.id, "service", (page) => withServiceAdded(page, groupId, service));
        }}
      />
      {selection && (
        <SelectionPanel
          key={keyOf(selection)}
          draft={draft}
          selection={selection}
          isNew={"id" in selection && selection.id === newId}
          complaints={complaints}
          onComplain={complain}
          onSelect={select}
          onClose={() => select(undefined)}
          onMoved={announceMove}
          onPartMoved={announcePartMove}
          onDelete={remove}
        />
      )}
      <DeletedStatus
        deletion={deletion?.page === page ? deletion : undefined}
        onUndo={() => undo?.()}
        onExpire={() => setDeletion(undefined)}
      />
      {/* Always there, so that what appears in it is read aloud, also when it repeats. */}
      <p role="status" className="sr-only">
        {step && <span key={step.count}>{t(`page.step.${step.direction}`)}</span>}
      </p>
      {/* Its own, so that a move and an undone change do not replace each other. */}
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
  complaints: number;
  onComplain: () => void;
  onSelect: (selection: Selection) => void;
  onClose: () => void;
  onMoved: (moved: Page, id: string) => void;
  onPartMoved: (moved: Page, kind: HeaderPartKind) => void;
  onDelete: (deletion: Deletion, without: (page: Page, id: string) => Page) => void;
};

/** Nothing when what was selected no longer exists, as after undoing its creation. */
function SelectionPanel(props: PanelProps) {
  const { draft, selection, isNew, complaints } = props;
  const { onComplain, onSelect, onClose, onMoved, onPartMoved, onDelete } = props;
  const { t } = useTranslation();
  const { page, change, settle } = draft;
  const panel = { complaints, onComplain, startsInField: isNew, onSettle: settle, onClose };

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
  if (selection.kind === "group") {
    const group = groupsOf(page).find((group) => group.id === id);
    if (!group) return null;
    const name = group.name || t("group.new");
    return (
      <EditorPanel
        {...panel}
        subjectId={id}
        isIncomplete={isBlockIncomplete(group)}
        // Not only the name, which the Block's own heading already is.
        title={t("actions.editNamed", { name })}
      >
        <GroupFields
          group={group}
          onChange={(values, action) =>
            change((page) => withGroupChanged(page, id, values), `${id} ${action}`)
          }
          moves={movesWith(withBlockMoved)}
          onDelete={() => onDelete({ id, name }, withoutBlock)}
        />
      </EditorPanel>
    );
  }

  if (selection.kind === "server") {
    const server = page.blocks.find((block) => block.id === id);
    if (server?.kind !== "server") return null;
    const name = server.name || t("server.new");
    return (
      <EditorPanel
        {...panel}
        subjectId={id}
        isIncomplete={isBlockIncomplete(server)}
        // Not only the name, which the Block's own heading already is.
        title={t("actions.editNamed", { name })}
      >
        <ServerFields
          server={server}
          onChange={(values, action) =>
            change((page) => withServerChanged(page, id, values), `${id} ${action}`)
          }
          moves={movesWith(withBlockMoved)}
          onDelete={() => onDelete({ id, name }, withoutBlock)}
        />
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
    <EditorPanel {...panel} subjectId={id} isIncomplete={isIncomplete(service)} title={name}>
      <ServiceFields
        service={service}
        groups={groupsOf(page)}
        group={group}
        onChange={(values, action) =>
          change((page) => withServiceChanged(page, id, values), `${id} ${action}`)
        }
        moves={movesWith(withServiceMoved)}
        onChooseGroup={(groupId) =>
          change((page) => withServicePlaced(page, id, { id: groupId, side: "end" }))
        }
        onDelete={() => onDelete({ id, name }, withoutService)}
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
