import { useMutation } from "@tanstack/react-query";
import {
  type IntegrationDraftTest,
  type IntegrationDraftTestRequest,
  type IntegrationExampleTestRequest,
  type IntegrationFailure,
  type IntegrationPreview,
  integrationDraftTestRequestSchema,
  integrationExampleTestRequestSchema,
} from "@varanda/contract";
import { useId, useState } from "react";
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
import { asCode, CheckedInput, CheckedTextArea } from "./checked-text.tsx";
import { useWritten } from "./connection-fields.tsx";
import { type DefinitionDraft, testedPartsOf } from "./definition-draft.ts";
import { formatFigureValue } from "./format-figure.ts";
import { IntegrationRows } from "./integration-rows.tsx";
import type { useAnswerPicker } from "./use-answer-picker.tsx";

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
type Props = { draft: DefinitionDraft; picker: Picker };

/**
 * Tries a definition still being written, at an address or with answers pasted by hand. What is
 * typed here stays here: it is not part of the draft, so it can be neither saved nor undone with it.
 */
export function IntegrationTester({ draft, picker }: Props) {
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
  // What was found is about what was tested, not about what was typed since.
  const isAboutThis = JSON.stringify(variables) === JSON.stringify(request);
  const hasExample = draft.routes.some(({ key }) => examples[key]?.trim());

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

  return (
    // Not in the form of the draft, so that Enter tests, and what is missing here never holds up Save.
    <form
      aria-labelledby={titleId}
      className="varanda-integration-tester flex min-w-0 flex-col gap-4 self-start max-sm:border-line max-sm:border-t max-sm:pt-5"
      onSubmit={(event) => {
        event.preventDefault();
        setIsIncomplete(!request);
        if (request && !isPending) mutate(request);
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
      {isAboutThis && <ErrorMessage error={error} />}
      {data && !isAboutThis && !isPending && (
        <HelpText role="status">{t("integrations.editor.test.changed")}</HelpText>
      )}
      {data && isAboutThis && !data.isSuccessful && <Failure reason={data.reason} />}
      {data?.isSuccessful && isAboutThis && <Reading preview={data.preview} />}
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

/** What each expression read from the answers, or why it could not. */
function Reading({ preview }: { preview: IntegrationPreview }) {
  const { t, i18n } = useTranslation();
  const written = useWritten();
  const { figures, figureFailures, list, listFailure, failure } = preview;
  if (failure) return <Failure reason={failure} />;
  return (
    <>
      <p role="status">{t("integrations.editor.test.answered")}</p>
      {figures.length === 0 && !list && !listFailure && (
        <HelpText>{t("integrations.editor.test.nothingRead")}</HelpText>
      )}
      {figures.length > 0 && (
        <dl className="varanda-integration-reading flex flex-col gap-2">
          {figures.map((figure) => {
            const reason = figureFailures[figure.id];
            return (
              <div key={figure.id} className="flex flex-wrap items-baseline gap-x-3">
                <dt className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  {written(figure.description)}
                </dt>
                <dd className={reason ? "basis-full" : "font-medium tabular-nums"}>
                  {reason ? <Failure reason={reason} /> : formatFigureValue(figure, i18n.language)}
                </dd>
              </div>
            );
          })}
        </dl>
      )}
      {(list || listFailure) && (
        <div className="flex flex-col gap-2">
          <p className="font-medium">{t("integrations.details.list")}</p>
          {listFailure && <Failure reason={listFailure} />}
          {list && <IntegrationRows {...list} />}
          {list?.rows.length === 0 && (
            <HelpText>{t("integrations.editor.test.emptyList")}</HelpText>
          )}
        </div>
      )}
    </>
  );
}

/** Said to whoever writes the Integration, and not to whoever only uses it. */
const failuresOfWriting = [
  "unreachable",
  "route-refused",
  "not-json",
  "answer-changed",
  "invalid-expression",
] as const;

function Failure({ reason }: { reason: IntegrationFailure }) {
  const { t } = useTranslation();
  const ofWriting = failuresOfWriting.find((failure) => failure === reason);
  return (
    <ErrorText>
      {ofWriting
        ? t(`integrations.editor.test.failures.${ofWriting}`)
        : t(`integration.failures.${reason}`)}
    </ErrorText>
  );
}
