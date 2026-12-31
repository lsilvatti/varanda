import { maximumIntegrationFigures } from "@varanda/contract";
import { type FocusEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";
import { Actions, Button, Dialog, HelpText } from "../components/index.ts";
import {
  countPicked,
  expressionAt,
  type ListPart,
  listPicked,
  type Picked,
  rowPartPicked,
  rowStepsOf,
  type Steps,
  type Target,
  valuePicked,
} from "./answer-picking.ts";
import type { Choice } from "./answer-tree.tsx";
import { useWritten } from "./connection-fields.tsx";
import type { DefinitionDraft } from "./definition-draft.ts";

/** What a choice can still become, while the Administrator is asked. */
type Question = Choice & { rowSteps: Steps | undefined };

type Options = {
  draft: DefinitionDraft;
  onChange: (values: Partial<DefinitionDraft>) => void;
  /** Brings in sight the tab with what was filled. */
  onShow: (tab: "figures" | "list") => void;
};

/** Says which expression field a control is, so that what is chosen in an answer can fill it. */
export const targetProps = (target: Target) => ({
  "data-target": "figure" in target ? `figure:${target.figure}` : `list:${target.part}`,
});

function targetOf(element: Element): Target | undefined {
  const [kind, name] = element.getAttribute("data-target")?.split(/:(.*)/) ?? [];
  if (!name) return undefined;
  return kind === "figure" ? { figure: name } : { part: name as ListPart };
}

/**
 * Turns what is chosen in an answer into the expressions of a draft. The expression field that had
 * the focus last is filled, until another is chosen or the Administrator says otherwise, because
 * the answers are far from the fields in the order of Tab.
 */
export function useAnswerPicker({ draft, onChange, onShow }: Options) {
  const { t } = useTranslation();
  const written = useWritten();
  const [focused, setFocused] = useState<Target>();
  const [question, setQuestion] = useState<Question>();
  const [message, setMessage] = useState("");
  const asked = useRef<Element | null>(null);

  const figureName = (id: string) => {
    const index = draft.figures.findIndex((figure) => figure.id === id);
    const figure = draft.figures[index];
    if (!figure) return undefined;
    return (
      written(figure.description).trim() || t("integrations.editor.figure", { number: index + 1 })
    );
  };
  const fieldName = (target: Target) => {
    if ("part" in target) {
      return t("integrations.editor.picker.listField", {
        part: t(`integrations.details.${target.part}`),
      });
    }
    return t("integrations.editor.picker.figureField", { name: figureName(target.figure) });
  };
  // Its figure may have been removed, and the list turned off.
  const target =
    focused && ("part" in focused ? draft.hasList : figureName(focused.figure) !== undefined)
      ? focused
      : undefined;

  function apply(picked: Picked, tab: "figures" | "list", into: Target | undefined) {
    if (picked.values) {
      onChange(picked.values);
      onShow(tab);
    }
    const { outcome } = picked;
    if (outcome.kind === "filled" && into) {
      setMessage(t("integrations.editor.picker.filled", { field: fieldName(into) }));
    } else if (outcome.kind === "added") {
      setMessage(t("integrations.editor.picker.added", { name: outcome.name }));
    } else if (outcome.kind === "listed") {
      setMessage(t("integrations.editor.picker.listed", { rows: outcome.rows }));
    } else if (outcome.kind === "full") {
      setMessage(t("integrations.editor.picker.full", { maximum: maximumIntegrationFigures }));
    }
  }

  function ask(next: Question) {
    asked.current = document.activeElement;
    setQuestion(next);
  }

  function choose(choice: Choice) {
    const { steps, value } = choice;
    const rowSteps = rowStepsOf(draft, steps);
    setMessage("");
    if (Array.isArray(value)) return ask({ ...choice, rowSteps });
    if (target && "part" in target) {
      if (target.part !== "rows" && rowSteps) {
        return apply(rowPartPicked(draft, target.part, rowSteps, value), "list", target);
      }
      const rows = draft.list.rows.trim();
      const why = target.part === "rows" ? "needsList" : rows ? "notInRow" : "noRows";
      setMessage(t(`integrations.editor.picker.${why}`, { field: fieldName(target), rows }));
      return;
    }
    // A value of a row can be meant for the list or for a figure, unless a figure was chosen.
    if (rowSteps && !target) return ask({ ...choice, rowSteps });
    apply(valuePicked(draft, target, steps, value), "figures", target);
  }

  /** The question goes first, so that the focus is back before anything changes around it. */
  function answer(act: () => void) {
    flushSync(() => setQuestion(undefined));
    (asked.current as HTMLElement | null)?.focus();
    act();
  }

  const isArray = Array.isArray(question?.value);

  return {
    choose,
    rows: draft.hasList ? draft.list.rows.trim() : undefined,
    /** For the form of the draft: remembers the expression field that has the focus. */
    onFocus: ({ target }: FocusEvent) => {
      const next = targetOf(target);
      if (next) setFocused(next);
    },
    forget: () => setFocused(undefined),
    status: (
      <div className="varanda-answer-picker flex min-w-0 flex-col items-start gap-2">
        <HelpText>
          {target
            ? t("integrations.editor.picker.filling", { field: fieldName(target) })
            : t("integrations.editor.picker.help")}
        </HelpText>
        {target && (
          <Button onClick={() => setFocused(undefined)}>
            {t("integrations.editor.picker.stop")}
          </Button>
        )}
        {/* Always there, so that what appears in it is read aloud. */}
        <p role="status" className="[overflow-wrap:anywhere] empty:sr-only">
          {message}
        </p>
      </div>
    ),
    dialog: question && (
      <Dialog
        title={
          isArray
            ? t("integrations.editor.picker.arrayQuestion", {
                path: expressionAt(question.steps),
              })
            : t("integrations.editor.picker.rowQuestion", { name: question.steps.at(-1) })
        }
        onClose={() => answer(() => {})}
        // Otherwise, one opened by Escape takes the dialog below with it at the next Escape.
        onDismiss={(dialog) => dialog.close()}
      >
        <Actions>
          <Button onClick={() => answer(() => {})}>{t("actions.cancel")}</Button>
          {isArray ? (
            <>
              <Button
                onClick={() =>
                  answer(() =>
                    apply(
                      countPicked(
                        draft,
                        target && "figure" in target ? target : undefined,
                        question.steps,
                      ),
                      "figures",
                      target,
                    ),
                  )
                }
              >
                {t("integrations.editor.picker.count")}
              </Button>
              <Button
                variant="primary"
                onClick={() =>
                  answer(() => {
                    setFocused(undefined);
                    apply(listPicked(draft, question.steps), "list", undefined);
                  })
                }
              >
                {t("integrations.editor.picker.useAsList")}
              </Button>
            </>
          ) : (
            <>
              <Button
                onClick={() =>
                  answer(() =>
                    apply(
                      valuePicked(draft, undefined, question.steps, question.value),
                      "figures",
                      undefined,
                    ),
                  )
                }
              >
                {t("integrations.editor.picker.newFigure")}
              </Button>
              {(["title", "detail", "progress"] as const)
                .filter((part) => part !== "progress" || typeof question.value === "number")
                .map((part) => (
                  <Button
                    key={part}
                    onClick={() =>
                      answer(() => {
                        const picked = rowPartPicked(
                          draft,
                          part,
                          question.rowSteps ?? [],
                          question.value,
                        );
                        apply(picked, "list", { part });
                      })
                    }
                  >
                    {t(`integrations.details.${part}`)}
                  </Button>
                ))}
            </>
          )}
        </Actions>
      </Dialog>
    ),
  };
}
