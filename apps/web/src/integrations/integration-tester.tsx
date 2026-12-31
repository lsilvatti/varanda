import { useMutation } from "@tanstack/react-query";
import {
  type IntegrationDraftTest,
  type IntegrationDraftTestRequest,
  type IntegrationExampleTestRequest,
  type IntegrationPreview,
  integrationDraftTestRequestSchema,
  integrationExampleTestRequestSchema,
} from "@varanda/contract";
import { useEffect, useId, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { testIntegrationDraft, testIntegrationExample } from "../api.ts";
import {
  Button,
  CheckboxField,
  ChoiceField,
  ErrorText,
  HelpText,
  InputField,
  ownUndo,
  TextAreaField,
  Title,
} from "../components/index.ts";
import { isWebAddress } from "../page/page-changes.ts";
import { ErrorMessage } from "../shell/index.ts";
import { AnswerTree, useJson } from "./answer-tree.tsx";
import { BannerPreview } from "./banner-preview.tsx";
import { asCode, CheckedInput, CheckedTextArea } from "./checked-text.tsx";
import { useWritten } from "./connection-fields.tsx";
import { type DefinitionDraft, testedPartsOf } from "./definition-draft.ts";
import { FailureText } from "./expression-feedback.tsx";
import type { useAnswerPicker } from "./use-answer-picker.tsx";
import { evaluationRequestOf, type SeededPreview } from "./use-live-evaluation.ts";

type Request =
  | { source: "service"; body: IntegrationDraftTestRequest }
  | { source: "example"; body: IntegrationExampleTestRequest };

/** Both sources give the same, except that an example never fails as a whole. */
async function send({ source, body }: Request): Promise<IntegrationDraftTest> {
  if (source === "service") return testIntegrationDraft(body);
  return {
    isSuccessful: true,
    answers: body.answers,
    preview: await testIntegrationExample(body),
  };
}

/** By the key of a row, so that a value follows its route or extra field when that is renamed. */
type ByRow = Record<string, string>;

type Picker = Pick<ReturnType<typeof useAnswerPicker>, "choose" | "rows" | "status">;
type Props = {
  draft: DefinitionDraft;
  picker: Picker;
  /** Latest live evaluation preview, updated as expressions or units change. */
  livePreview: IntegrationPreview | undefined;
  liveError: Error | null;
  /** Reports the active JSON answers whenever the test result or pasted JSON changes. */
  onAnswersChange: (answers: Record<string, string> | undefined) => void;
  /** Seeds live evaluation with the preview from a manual test, avoiding a duplicate request. */
  onSeeded: (seeded: SeededPreview | undefined) => void;
};

function connectionKeyOf(body: IntegrationDraftTestRequest | undefined) {
  if (!body) return undefined;
  const { address, acceptsInvalidCertificate, key, extraFields, definition } = body;
  return JSON.stringify({
    address,
    acceptsInvalidCertificate,
    key,
    extraFields,
    routes: definition.routes,
    definitionKey: definition.key,
    definitionExtraFields: definition.extraFields,
  });
}

function parseJsonObject(text: string): boolean {
  if (!text.trim()) return false;
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * Tries a definition still being written, at an address or with answers pasted by hand. What is
 * typed here stays here: it is not part of the draft, so it can be neither saved nor undone with it.
 */
export function IntegrationTester({
  draft,
  picker,
  livePreview,
  liveError,
  onAnswersChange,
  onSeeded,
}: Props) {
  const { t } = useTranslation();
  const written = useWritten();
  const titleId = useId();
  const [source, setSource] = useState<Request["source"]>("service");
  const [address, setAddress] = useState("");
  const [key, setKey] = useState("");
  const [acceptsInvalidCertificate, setAcceptsInvalidCertificate] = useState(false);
  const [values, setValues] = useState<ByRow>({});
  const [examples, setExamples] = useState<ByRow>({});
  const [isIncomplete, setIsIncomplete] = useState(false);
  const { mutate, data, variables, isPending, error } = useMutation({ mutationFn: send });

  const request = requestOf();
  const hasExample = draft.routes.some(({ key }) => examples[key]?.trim());

  // Valid pasted answers by route name, used for live evaluation in example mode.
  const pastedAnswers = useMemo(() => {
    const entries = draft.routes.flatMap(({ key: rowKey, name }) => {
      const text = examples[rowKey] ?? "";
      return name && parseJsonObject(text) ? [[name, text]] : [];
    });
    return entries.length > 0 ? Object.fromEntries(entries) : undefined;
  }, [draft.routes, examples]);

  const isServiceCurrent =
    source === "service" &&
    variables?.source === "service" &&
    request?.source === "service" &&
    connectionKeyOf(variables.body) === connectionKeyOf(request.body);

  const activeAnswers =
    source === "example"
      ? pastedAnswers
      : isServiceCurrent && data?.isSuccessful
        ? data.answers
        : undefined;

  const activeAnswersKey = activeAnswers ? JSON.stringify(activeAnswers) : undefined;
  useEffect(() => {
    onAnswersChange(
      activeAnswersKey ? (JSON.parse(activeAnswersKey) as Record<string, string>) : undefined,
    );
  }, [activeAnswersKey, onAnswersChange]);

  function requestOf(): Request | undefined {
    const { figures, list, ...connection } = testedPartsOf(draft, (index) =>
      t("integrations.editor.figure", { number: index + 1 }),
    );
    if (source === "example") {
      const answers = draft.routes.flatMap(({ key, name }) =>
        examples[key]?.trim() ? [[name, examples[key]]] : [],
      );
      const example = { answers: Object.fromEntries(answers), figures, list };
      const body = integrationExampleTestRequestSchema.safeParse(example).data;
      return body && { source, body };
    }
    const typed = draft.extraFields.flatMap(({ key, name }) =>
      values[key]?.trim() ? [[name, values[key]]] : [],
    );
    const body = integrationDraftTestRequestSchema.safeParse({
      definition: { ...connection, figures, list },
      address,
      acceptsInvalidCertificate,
      key: key && draft.key.kind !== "none" ? { kind: "typed", text: key } : { kind: "none" },
      extraFields: Object.fromEntries(typed),
    }).data;
    return body && { source, body };
  }

  function runTest() {
    setIsIncomplete(!request);
    if (!request || isPending) return;
    mutate(request, {
      onSuccess: (result) => {
        if (!result.isSuccessful) {
          onSeeded(undefined);
          return;
        }
        const evalRequest = evaluationRequestOf(draft, result.answers, (index) =>
          t("integrations.editor.figure", { number: index + 1 }),
        );
        onSeeded(
          evalRequest ? { key: JSON.stringify(evalRequest), preview: result.preview } : undefined,
        );
      },
    });
  }

  const shownPreview =
    source === "service"
      ? data?.isSuccessful && isServiceCurrent
        ? (livePreview ?? data.preview)
        : undefined
      : (livePreview ??
        (data?.isSuccessful &&
        variables?.source === "example" &&
        JSON.stringify(variables) === JSON.stringify(request)
          ? data.preview
          : undefined));

  const showChangedNotice =
    source === "service" && Boolean(data) && !isServiceCurrent && !isPending;

  return (
    // Not in the form of the draft, so that Enter tests, and what is missing here never holds up Save.
    <form
      aria-labelledby={titleId}
      className="varanda-integration-tester flex min-w-0 flex-col gap-4 self-start max-lg:border-line max-lg:border-t max-lg:pt-5"
      onSubmit={(event) => {
        event.preventDefault();
        runTest();
      }}
    >
      <div>
        <Title as="h3" size="small" id={titleId}>
          {t("integrations.editor.test.title")}
        </Title>
        <HelpText>{t("integrations.editor.test.help")}</HelpText>
      </div>
      <ChoiceField
        label={t("integrations.editor.test.source")}
        options={(["service", "example"] as const).map((value) => ({
          value,
          label: t(`integrations.editor.test.sources.${value}`),
        }))}
        value={source}
        onChange={setSource}
      />
      {source === "service" ? (
        <>
          <CheckedInput
            {...asCode}
            {...ownUndo}
            type="url"
            label={t("integrations.editor.test.address")}
            help={t("integrations.editor.test.addressHelp")}
            value={address}
            onChange={({ target }) => setAddress(target.value)}
            problem={
              isWebAddress(address)
                ? undefined
                : t("fields.addressNeeded", { example: "http://192.168.1.10:8080" })
            }
            placeholder="http://192.168.1.10:8080"
            maxLength={2048}
            required
          />
          {draft.key.kind !== "none" && (
            <InputField
              {...ownUndo}
              type="password"
              label={t("integrations.editor.test.key")}
              value={key}
              onChange={({ target }) => setKey(target.value)}
              autoComplete="new-password"
              maxLength={200}
            />
          )}
          {draft.extraFields.map((field, index) => (
            <InputField
              {...asCode}
              {...ownUndo}
              key={field.key}
              label={t("integrations.editor.test.extraField", {
                name:
                  written(field.label).trim() ||
                  t("integrations.editor.extraField", { number: index + 1 }),
              })}
              value={values[field.key] ?? ""}
              onChange={({ target }) => setValues({ ...values, [field.key]: target.value })}
              placeholder={field.default}
              maxLength={200}
            />
          ))}
          <CheckboxField
            label={t("service.acceptsInvalidCertificate")}
            checked={acceptsInvalidCertificate}
            onChange={({ target }) => setAcceptsInvalidCertificate(target.checked)}
          />
        </>
      ) : (
        <>
          {/* Above the answers, and there before them, so that typing one moves nothing. */}
          {picker.status}
          {draft.routes.map((route, index) => (
            <ExampleField
              key={route.key}
              label={t("integrations.editor.test.answerOf", { name: route.name || index + 1 })}
              text={examples[route.key] ?? ""}
              isNeeded={index === 0 && !hasExample}
              onChange={(text) => setExamples({ ...examples, [route.key]: text })}
              name={route.name}
              picker={picker}
            />
          ))}
        </>
      )}
      <Button type="submit" className="self-start" isBusy={isPending}>
        {t(isPending ? "integration.testing" : "integration.test")}
      </Button>
      {isIncomplete && !request && (
        <ErrorText>{t("integrations.editor.test.incomplete")}</ErrorText>
      )}
      {isServiceCurrent && <ErrorMessage error={error} />}
      {!error && <ErrorMessage error={liveError} />}
      {showChangedNotice && (
        <HelpText role="status">{t("integrations.editor.test.changed")}</HelpText>
      )}
      {data && isServiceCurrent && !data.isSuccessful && <FailureText reason={data.reason} />}
      {shownPreview && <BannerPreview draft={draft} preview={shownPreview} />}
      {source === "service" && data?.isSuccessful && (
        <>
          {picker.status}
          {Object.entries(data.answers).map(([name, answer]) => (
            <Answer key={name} name={name} text={answer} picker={picker} />
          ))}
        </>
      )}
    </form>
  );
}

type ExampleProps = {
  label: string;
  text: string;
  /** While there is no answer at all, there is nothing to test. */
  isNeeded: boolean;
  onChange: (text: string) => void;
  /** Of the route. Without one, no expression can start with it. */
  name: string;
  picker: Picker;
};

function ExampleField({ label, text, isNeeded, onChange, name, picker }: ExampleProps) {
  const { t } = useTranslation();
  // An answer can be long, and the rest of the editor changes more often than it does.
  const json = useJson(text);
  const isReadable = text.trim() === "" || json !== undefined;
  const problem = isNeeded ? "exampleNeeded" : isReadable ? undefined : "notJson";
  return (
    <>
      <CheckedTextArea
        {...asCode}
        {...ownUndo}
        label={label}
        help={t("integrations.editor.test.exampleHelp")}
        value={text}
        onChange={({ target }) => onChange(target.value)}
        problem={problem && t(`integrations.editor.test.${problem}`)}
        placeholder='{ "count": 3 }'
        rows={6}
      />
      {name && json !== undefined && (
        <AnswerTree name={name} json={json} rows={picker.rows} onChoose={picker.choose} />
      )}
    </>
  );
}

/** Enough to find a value by eye, and little enough for a phone to draw. */
const maximumShownLength = 20_000;

/**
 * As a tree, to choose from. What is not JSON is shown as it came, in a field, so that it can be
 * scrolled, selected and copied with the keyboard.
 */
function Answer({ name, text, picker }: { name: string; text: string; picker: Picker }) {
  const { t } = useTranslation();
  const json = useJson(text);
  if (json !== undefined) {
    return <AnswerTree name={name} json={json} rows={picker.rows} onChoose={picker.choose} />;
  }
  return (
    <TextAreaField
      {...ownUndo}
      label={t("integrations.editor.test.answerOf", { name })}
      help={text.length > maximumShownLength ? t("integrations.editor.test.answerCut") : undefined}
      value={text.slice(0, maximumShownLength)}
      readOnly
      wrap="off"
      rows={10}
    />
  );
}
