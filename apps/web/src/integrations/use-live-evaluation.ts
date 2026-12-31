import {
  type IntegrationExampleTestRequest,
  type IntegrationPreview,
  integrationExampleTestRequestSchema,
} from "@varanda/contract";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { testIntegrationExample } from "../api.ts";
import { type DefinitionDraft, testedPartsOf } from "./definition-draft.ts";

/** Builds the evaluator payload for the current expressions and active answers, if any. */
export function evaluationRequestOf(
  draft: DefinitionDraft,
  answers: Record<string, string> | undefined,
  nameOfFigure: (index: number) => string,
): IntegrationExampleTestRequest | undefined {
  if (!answers || Object.keys(answers).length === 0) return undefined;
  const { figures, list } = testedPartsOf(draft, nameOfFigure);
  if (figures.length === 0 && !list) return undefined;
  return integrationExampleTestRequestSchema.safeParse({ answers, figures, list }).data;
}

export type SeededPreview = { key: string; preview: IntegrationPreview };

type Options = {
  draft: DefinitionDraft;
  /** Active answers from a live test or valid pasted JSON. Undefined when none are available. */
  answers: Record<string, string> | undefined;
  /** Preview already returned by a manual test for the same request, to avoid a duplicate call. */
  seeded?: SeededPreview | undefined;
  debounceMs?: number;
};

type Evaluated = {
  key: string;
  preview: IntegrationPreview;
};

/**
 * Evaluates the draft's expressions live (debounced) against the active answers via the backend
 * evaluator, discarding stale responses when the Administrator keeps typing.
 */
export function useLiveEvaluation({ draft, answers, seeded, debounceMs = 250 }: Options) {
  const { t } = useTranslation();
  const [evaluated, setEvaluated] = useState<Evaluated>();
  const [error, setError] = useState<Error | null>(null);
  const [isPending, setIsPending] = useState(false);
  const sequence = useRef(0);
  const latestRequest = useRef<IntegrationExampleTestRequest | undefined>(undefined);

  const request = evaluationRequestOf(draft, answers, (index) =>
    t("integrations.editor.figure", { number: index + 1 }),
  );
  latestRequest.current = request;
  const key = request ? JSON.stringify(request) : undefined;
  const hasAnswers = answers !== undefined && Object.keys(answers).length > 0;

  // Prefer a matching seeded preview from a manual test, otherwise the latest live result.
  const active =
    seeded && seeded.key === key
      ? seeded
      : hasAnswers && evaluated && evaluated.key === key
        ? evaluated
        : undefined;
  const lastPreview = hasAnswers ? (active?.preview ?? evaluated?.preview) : undefined;
  const needsEvaluation = Boolean(request && key && active?.key !== key);

  useEffect(() => {
    if (!key || !needsEvaluation) {
      setIsPending(false);
      return;
    }
    const id = ++sequence.current;
    const timer = setTimeout(() => {
      const payload = latestRequest.current;
      if (!payload) return;
      setIsPending(true);
      setError(null);
      testIntegrationExample(payload)
        .then((preview) => {
          if (sequence.current !== id) return;
          setEvaluated({ key, preview });
          setIsPending(false);
        })
        .catch((caught: unknown) => {
          if (sequence.current !== id) return;
          setError(caught instanceof Error ? caught : new Error(String(caught)));
          setIsPending(false);
        });
    }, debounceMs);
    return () => {
      clearTimeout(timer);
    };
  }, [debounceMs, key, needsEvaluation]);

  // Clear stale results when answers disappear (e.g. switched source or cleared pasted JSON).
  useEffect(() => {
    if (!hasAnswers) {
      sequence.current += 1;
      setEvaluated(undefined);
      setError(null);
      setIsPending(false);
    }
  }, [hasAnswers]);

  return {
    preview: lastPreview,
    isPending,
    error: hasAnswers ? error : null,
  };
}
