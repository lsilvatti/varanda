import {
  type IntegrationPreview,
  integrationUnits,
  maximumIntegrationFigures,
} from "@varanda/contract";
import { type Ref, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, ErrorText, Icon, SelectField } from "../components/index.ts";
import { MoveButtons } from "../page/move-buttons.tsx";
import { useMeasures } from "../use-measures.ts";
import { useReorder } from "../use-reorder.ts";
import { asCode, CheckedInput, CheckedTextArea } from "./checked-text.tsx";
import { type DefinitionFieldsProps, useWritten, withRow } from "./connection-fields.tsx";
import { newFigure } from "./definition-draft.ts";
import { DefinitionRows } from "./definition-rows.tsx";
import { ExpressionFeedback, figureFeedbackOf } from "./expression-feedback.tsx";
import { SyntaxHelp } from "./syntax-help.tsx";
import { targetProps } from "./use-answer-picker.tsx";

type Props = DefinitionFieldsProps & {
  /** When there is neither a figure nor a list, beside what adds one. */
  missing: string | undefined;
  addRef: Ref<HTMLButtonElement>;
  /** Latest live evaluation preview, used to show inline results and errors beside expressions. */
  preview?: IntegrationPreview | undefined;
};

/** What the Integration reads, in the order in which a Banner shows it. */
export function FigureDrafts({ draft, onChange, problemAt, missing, addRef, preview }: Props) {
  const { t } = useTranslation();
  const measures = useMeasures();
  const written = useWritten();
  const helpId = useId();
  const missingId = useId();
  const feedbackBaseId = useId();
  const [announcement, setAnnouncement] = useState("");
  const { figures, routes } = draft;
  const nameOf = ({ description }: (typeof figures)[number], index: number) =>
    written(description).trim() || t("integrations.editor.figure", { number: index + 1 });

  function move(id: string, to: number, action?: string) {
    const from = figures.findIndex((figure) => figure.id === id);
    const figure = figures[from];
    if (!figure || to === from || to < 0 || to >= figures.length) return;
    onChange({ figures: figures.toSpliced(from, 1).toSpliced(to, 0, figure) }, action);
  }

  /** Whoever drags sees where the figure goes. The others are told. */
  function moveAndAnnounce(id: string, to: number) {
    const from = figures.findIndex((figure) => figure.id === id);
    const figure = figures[from];
    if (!figure || !figures[to]) return;
    move(id, to);
    setAnnouncement(t("page.moved", { name: nameOf(figure, from), place: to + 1 }));
  }

  // All the places passed while dragging are one step of Undo.
  const { draggedKey, handleOf } = useReorder(
    (id: string, to) => move(id, to, `drag ${id}`),
    moveAndAnnounce,
  );

  return (
    <>
      <DefinitionRows
        title={t("integrations.details.figures")}
        help={t("integrations.editor.figuresHelp")}
        helpId={helpId}
        rows={figures}
        keyOf={({ id }) => id}
        nameOf={nameOf}
        isWritten={({ expression }) => expression.trim() !== ""}
        maximum={maximumIntegrationFigures}
        addLabel={t("integrations.editor.addFigure")}
        addRef={addRef}
        addDescribedBy={missing && missingId}
        onAdd={() => onChange({ figures: [...figures, newFigure()] })}
        onRemove={(figure) => onChange({ figures: figures.filter((other) => other !== figure) })}
        propsOf={({ id }) => ({ "data-dragged": id === draggedKey || undefined })}
        grip={(figure, index) => (
          <Button
            shape="square"
            variant="quiet"
            className="varanda-grip"
            aria-label={t("actions.move", { name: nameOf(figure, index) })}
            aria-describedby={helpId}
            {...handleOf(figure.id, index)}
          >
            <Icon name="grip" />
          </Button>
        )}
        tools={(figure, index) => (
          <MoveButtons
            name={nameOf(figure, index)}
            canMove={(offset) => figures[index + offset] !== undefined}
            onMove={(offset) => moveAndAnnounce(figure.id, index + offset)}
          />
        )}
      >
        {(figure, index) => {
          const change = (values: Partial<typeof figure>, action?: string) =>
            onChange(
              { figures: withRow(figures, figure, values) },
              action && `figure ${action} ${figure.id}`,
            );
          const feedback = figure.expression.trim()
            ? figureFeedbackOf(preview, figure.id, measures.figure)
            : undefined;
          const feedbackId = feedback ? `${feedbackBaseId}-${figure.id}` : undefined;
          return (
            <>
              <CheckedInput
                label={t("integrations.editor.description")}
                value={written(figure.description)}
                onChange={({ target }) => change({ description: target.value }, "description")}
                problem={problemAt(`figures.${index}.description`)}
                maxLength={100}
                required
              />
              <div className="flex min-w-0 flex-col gap-1.5">
                <CheckedTextArea
                  {...asCode}
                  {...targetProps({ figure: figure.id })}
                  label={t("integrations.editor.expression")}
                  help={t("integrations.editor.expressionHelp", {
                    route: routes[0]?.name || "data",
                  })}
                  aria-describedby={feedbackId}
                  value={figure.expression}
                  onChange={({ target }) => change({ expression: target.value }, "expression")}
                  problem={problemAt(`figures.${index}.expression`)}
                  maxLength={1000}
                  required
                />
                <ExpressionFeedback id={feedbackId} feedback={feedback} />
              </div>
              <SelectField
                label={t("integrations.editor.unit")}
                value={figure.unit}
                onChange={({ target }) =>
                  change({
                    unit: integrationUnits.find((unit) => unit === target.value) ?? figure.unit,
                  })
                }
              >
                {integrationUnits.map((unit) => (
                  <option key={unit} value={unit}>
                    {t(`integrations.units.${unit}`)}
                  </option>
                ))}
              </SelectField>
            </>
          );
        }}
      </DefinitionRows>
      <SyntaxHelp routes={routes} />
      {missing && <ErrorText id={missingId}>{missing}</ErrorText>}
      {/* Always there, so that what appears in it is read aloud. */}
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </>
  );
}
