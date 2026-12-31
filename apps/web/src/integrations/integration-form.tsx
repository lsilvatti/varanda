import type { CustomIntegration, Integration } from "@varanda/contract";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";
import { Actions, Button, ConfirmDialog, Dialog, Tabs } from "../components/index.ts";
import { startHistory } from "../history.ts";
import { ErrorMessage, HistoryButtons } from "../shell/index.ts";
import { settlingWith, useHistory } from "../use-history.ts";
import { ConnectionFields } from "./connection-fields.tsx";
import {
  type DefinitionDraft,
  definitionOf,
  draftOf,
  type Impact,
  impactOf,
  isSameDefinition,
  newDraft,
  problemsOf,
} from "./definition-draft.ts";
import { FigureDrafts } from "./figure-drafts.tsx";
import { IntegrationTester } from "./integration-tester.tsx";
import { ListDraftFields } from "./list-draft-fields.tsx";
import { useAnswerPicker } from "./use-answer-picker.tsx";
import { useIntegrationSave } from "./use-integrations.ts";
import { type SeededPreview, useLiveEvaluation } from "./use-live-evaluation.ts";

/** One of the Administrator's own. The ready-made ones cannot be edited. */
export type EditedIntegration = Pick<Integration, "id"> & { definition: CustomIntegration };

type Props = {
  /** Left out for a new one. */
  edited?: EditedIntegration | undefined;
  /** Names of the Services that use it. Undefined while the Page is not known. */
  usedBy?: readonly string[] | undefined;
  onClose: () => void;
  /** Tells whether there are changes that leaving the screen would lose. */
  onChangedChange?: ((hasChanges: boolean) => void) | undefined;
};

/** Creates or edits an Integration, which is saved by itself, and tries it before that. */
export function IntegrationForm({ edited, usedBy, onClose, onChangedChange }: Props) {
  const { t } = useTranslation();
  const formId = useId();
  const form = useRef<HTMLFormElement>(null);
  const addFigure = useRef<HTMLButtonElement>(null);
  const [initial] = useState(() => (edited ? draftOf(edited.definition) : newDraft()));
  const history = useHistory(
    () => startHistory<DefinitionDraft>(initial),
    () => form.current?.closest("dialog"),
  );
  const draft = history.present;
  const problems = problemsOf(draft);
  const hasChanges = !isSameDefinition(draft, initial);
  const [openTab, setOpenTab] = useState("connection");
  const [isAsking, setIsAsking] = useState(false);
  const [showsNothing, setShowsNothing] = useState(false);
  /** What saving would do to the Services, until the Administrator accepts it. */
  const [warned, setWarned] = useState<{ definition: CustomIntegration; impact: Impact }>();
  const [liveAnswers, setLiveAnswers] = useState<Record<string, string>>();
  const [seeded, setSeeded] = useState<SeededPreview>();
  const save = useIntegrationSave(edited?.id);
  const evaluation = useLiveEvaluation({ draft, answers: liveAnswers, seeded });
  const handleAnswersChange = useCallback(
    (answers: Record<string, string> | undefined) => setLiveAnswers(answers),
    [],
  );

  useEffect(() => {
    onChangedChange?.(hasChanges);
    return () => onChangedChange?.(false);
  }, [hasChanges, onChangedChange]);

  // The name, which comes first. The dialog would focus its own first button.
  useEffect(() => form.current?.querySelector("input")?.focus(), []);

  // Closed by the browser, which then returns the focus to where it was.
  const close = () => form.current?.closest("dialog")?.close();
  const cancel = () => (hasChanges ? setIsAsking(true) : close());

  const change = (values: Partial<DefinitionDraft>, action?: string) =>
    history.change((current) => ({ ...current, ...values }), action);

  const fieldProps = {
    draft,
    onChange: change,
    problemAt: (place: string) => {
      const problem = problems.get(place);
      return problem && t(`integrations.editor.problems.${problem}`);
    },
  };

  const picker = useAnswerPicker({ draft, onChange: change, onShow: setOpenTab });

  const send = (definition: CustomIntegration) => save.mutate(definition, { onSuccess: close });

  function submit() {
    if (save.isPending) return;
    const definition = definitionOf(draft, edited?.definition.origin ?? "created");
    if (!definition) {
      // Every field is right, so what is missing is something to show.
      flushSync(() => {
        setOpenTab("figures");
        setShowsNothing(true);
      });
      addFigure.current?.focus();
      return;
    }
    if (edited && usedBy?.length !== 0) {
      const impact = impactOf(edited.definition, definition);
      if (impact.changed.length > 0) return setWarned({ definition, impact });
    }
    send(definition);
  }

  return (
    <>
      <Dialog
        title={
          edited
            ? t("actions.editNamed", { name: edited.definition.name })
            : t("integrations.create")
        }
        size="wide"
        className="varanda-integration-form"
        tools={<HistoryButtons undo={history.undo} redo={history.redo} step={history.step} />}
        onClose={onClose}
        onDismiss={cancel}
        footer={
          <>
            <ErrorMessage error={save.error} />
            <Actions>
              <Button onClick={cancel}>{t("actions.cancel")}</Button>
              <Button type="submit" form={formId} variant="primary" isBusy={save.isPending}>
                {t("integrations.editor.save")}
              </Button>
            </Actions>
          </>
        }
      >
        {/* The test beside the fields on wide screens, and stacked vertically below them on narrow ones and 200% zoom. */}
        <div className="grid grid-cols-[minmax(0,1fr)] gap-x-8 gap-y-5 lg:grid-cols-2">
          <form
            ref={form}
            id={formId}
            className="min-w-0"
            {...settlingWith(history.settle)}
            onFocus={picker.onFocus}
            onSubmit={(event) => {
              event.preventDefault();
              submit();
            }}
          >
            <Tabs
              label={t("integrations.editor.tabs.label")}
              openId={openTab}
              onOpenChange={(tab) => {
                setOpenTab(tab);
                picker.forget();
              }}
              tabs={[
                {
                  id: "connection",
                  label: t("integrations.editor.tabs.connection"),
                  content: <ConnectionFields {...fieldProps} />,
                },
                {
                  id: "figures",
                  label: t("integrations.details.figures"),
                  content: (
                    <FigureDrafts
                      {...fieldProps}
                      addRef={addFigure}
                      preview={evaluation.preview}
                      missing={
                        showsNothing && draft.figures.length === 0 && !draft.hasList
                          ? t("integrations.editor.nothingShown")
                          : undefined
                      }
                    />
                  ),
                },
                {
                  id: "list",
                  label: t("integrations.details.list"),
                  content: <ListDraftFields {...fieldProps} preview={evaluation.preview} />,
                },
              ]}
            />
          </form>
          <IntegrationTester
            draft={draft}
            picker={picker}
            livePreview={evaluation.preview}
            liveError={evaluation.error}
            onAnswersChange={handleAnswersChange}
            onSeeded={setSeeded}
          />
        </div>
      </Dialog>
      {/* Beside the dialog, so that its closing is not taken for the closing of the editor. */}
      {picker.dialog}
      {isAsking && (
        <ConfirmDialog
          title={t("integrations.editor.confirmDiscard")}
          confirmLabel={t("actions.discard")}
          cancelLabel={t("leave.stay")}
          onCancel={() => setIsAsking(false)}
          onConfirm={close}
        />
      )}
      {edited && warned && (
        <ConfirmDialog
          title={t("integrations.warning.title", { name: edited.definition.name })}
          confirmLabel={t("integrations.warning.confirm")}
          cancelLabel={t("leave.stay")}
          onCancel={() => setWarned(undefined)}
          onConfirm={() => {
            setWarned(undefined);
            send(warned.definition);
          }}
        >
          <ImpactText impact={warned.impact} usedBy={usedBy} />
        </ConfirmDialog>
      )}
    </>
  );
}

type ImpactProps = { impact: Impact; usedBy: readonly string[] | undefined };

/** Which part changed, and what each Service that uses the Integration will need because of it. */
function ImpactText({ impact: { changed, storedKeys }, usedBy }: ImpactProps) {
  const { t } = useTranslation();
  return (
    <>
      <p>
        {usedBy
          ? t("integrations.warning.usedBy", { services: usedBy })
          : t("integrations.warning.maybeUsed")}{" "}
        {t("integrations.warning.changed", {
          parts: changed.map((part) => t(`integrations.warning.parts.${part}`)),
        })}
      </p>
      {storedKeys !== "kept" && <p>{t(`integrations.warning.keys.${storedKeys}`)}</p>}
      {changed.includes("extraFields") && <p>{t("integrations.warning.extraFields")}</p>}
    </>
  );
}
