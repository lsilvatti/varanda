import type {
  IntegrationDraftTest,
  IntegrationDraftTestRequest,
  IntegrationExampleTestRequest,
  IntegrationFailure,
  IntegrationPreview,
} from "@varanda/contract";
import { filledIn, sentKey } from "./integrations.ts";
import type { FetchAnswers, ReadAnswers } from "./ports.ts";

type Dependencies = { fetchAnswers: FetchAnswers; readAnswers: ReadAnswers };

export type IntegrationDrafts = ReturnType<typeof createIntegrationDrafts>;

/** About the answers themselves, so every part would fail in the same way. */
const failuresOfAnswers: readonly IntegrationFailure[] = ["not-json", "answer-too-large"];

/**
 * Tries a definition that is still being written. It knows no store, so that nothing of a test can
 * be kept, nor a key of a Service be used.
 */
export function createIntegrationDrafts({ fetchAnswers, readAnswers }: Dependencies) {
  async function evaluate({
    answers,
    figures,
    list,
  }: IntegrationExampleTestRequest): Promise<IntegrationPreview> {
    const preview: IntegrationPreview = {
      figures: figures.map(({ id, description, unit }) => ({ id, description, unit, value: null })),
      list: null,
      failure: null,
      figureFailures: {},
      listFailure: null,
    };
    const whole = await readAnswers(answers, { figures, list });
    if (whole.isSuccessful) return { ...preview, figures: whole.figures, list: whole.list };
    if (failuresOfAnswers.includes(whole.reason)) return { ...preview, failure: whole.reason };

    // One at a time tells which part is wrong, also when it is one that never ends.
    for (const [index, figure] of figures.entries()) {
      const read = await readAnswers(answers, { figures: [figure], list: undefined });
      const [found] = read.isSuccessful ? read.figures : [];
      if (found) preview.figures[index] = found;
      if (!read.isSuccessful) preview.figureFailures[figure.id] = read.reason;
    }
    if (list) {
      const read = await readAnswers(answers, { figures: [], list });
      if (read.isSuccessful) preview.list = read.list;
      else preview.listFailure = read.reason;
    }
    return preview;
  }

  return {
    evaluate,

    async test(request: IntegrationDraftTestRequest): Promise<IntegrationDraftTest> {
      const { definition, address, acceptsInvalidCertificate, extraFields } = request;
      const { routes, figures, list } = definition;
      const key = sentKey(definition.key, request.key.kind === "typed" ? request.key.text : null);
      if (!key) return { isSuccessful: false, reason: "missing-key" };
      const fetched = await fetchAnswers({
        address,
        acceptsInvalidCertificate,
        routes,
        extraFields: filledIn(definition, extraFields),
        key,
      });
      if (!fetched.isSuccessful) return { isSuccessful: false, reason: fetched.reason };
      const { answers } = fetched;
      return { isSuccessful: true, answers, preview: await evaluate({ answers, figures, list }) };
    },
  };
}
