import {
  type FigureChoice,
  type FigureKind,
  figureOptions,
  figureStyles,
  nameOfDisk,
  type Server,
} from "@varanda/contract";
import { type ComponentProps, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Button,
  CheckboxField,
  HelpText,
  Icon,
  InputField,
  ItemList,
  SelectField,
} from "../components/index.ts";
import { MoveButtons } from "../page/move-buttons.tsx";
import { useMeasures } from "../use-measures.ts";
import { useReorder } from "../use-reorder.ts";
import { type PartChoices, withDetail, withFigureChoice, withPart } from "./server-changes.ts";
import { useServerReport } from "./use-server-report.ts";

type ChoiceProps = {
  server: Server;
  /** The action tells which changes are undone together. */
  onChange: (values: Partial<Server>, action: string) => void;
};

type Props = ChoiceProps & {
  /** With the arrow keys or the buttons. */
  onMove: (kind: FigureKind, to: number) => void;
  /** Called for every place passed on the way. */
  onDrag: (kind: FigureKind, to: number) => void;
};

/** Which figures a server shows, in which order and how. */
export function FigureFields({ server, onChange, onMove, onDrag }: Props) {
  const { figureChoices } = server;
  const { t } = useTranslation();
  const { draggedKey, handleOf } = useReorder(onDrag, onMove);
  const helpId = useId();
  return (
    <>
      <ItemList aria-label={t("server.figureOrder")}>
        {figureChoices.map((choice, index) => (
          <FigureRow
            key={choice.kind}
            server={server}
            onChange={onChange}
            choice={choice}
            index={index}
            onMove={onMove}
            isDragged={choice.kind === draggedKey}
            grip={{ ...handleOf(choice.kind, index), "aria-describedby": helpId }}
          />
        ))}
      </ItemList>
      {figureChoices.every(({ isShown }) => !isShown) && (
        <HelpText role="status">{t("server.allHidden")}</HelpText>
      )}
      <HelpText id={helpId}>{t("server.figureOrderHelp")}</HelpText>
    </>
  );
}

type RowProps = ChoiceProps & {
  choice: FigureChoice;
  index: number;
  onMove: Props["onMove"];
  isDragged: boolean;
  grip: ComponentProps<typeof Button>;
};

function FigureRow(props: RowProps) {
  const { server, onChange, choice, index, onMove, isDragged, grip } = props;
  const { kind, isShown } = choice;
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const optionsId = useId();
  const name = t(`server.kinds.${kind}`);
  const { styles, details } = figureOptions[kind];
  const hasOptions = styles.length + details.length > 0;
  const change = (values: Partial<FigureChoice>, action: string) =>
    onChange(
      { figureChoices: withFigureChoice(server.figureChoices, kind, values) },
      `${action} ${kind}`,
    );
  return (
    <li data-dragged={isDragged || undefined}>
      {/* The place is of this line alone: over the options of another, the dragged one would go back and forth. */}
      <div data-place={index} className="varanda-list-row gap-0">
        {/* Wraps the move and options buttons below once the panel is too narrow to keep the label readable beside them. */}
        <div className="flex min-w-0 flex-[1_1_9rem] items-center">
          <Button
            shape="square"
            variant="quiet"
            className="varanda-grip"
            aria-label={t("actions.move", { name })}
            {...grip}
          >
            <Icon name="grip" />
          </Button>
          <CheckboxField
            label={name}
            className="flex-1"
            checked={isShown}
            onChange={(event) => change({ isShown: event.target.checked }, "show")}
          />
        </div>
        <div className="ml-auto flex max-w-full flex-wrap items-center justify-end">
          <MoveButtons
            name={name}
            canMove={(offset) => server.figureChoices[index + offset] !== undefined}
            onMove={(offset) => onMove(kind, index + offset)}
          />
          {hasOptions ? (
            <Button
              shape="square"
              variant="quiet"
              aria-label={t("server.figureOptions", { name })}
              aria-expanded={isOpen}
              aria-controls={optionsId}
              onClick={() => setIsOpen(!isOpen)}
            >
              <Icon name="edit" />
            </Button>
          ) : (
            // As wide as the button of the others, so that the arrows stay in line.
            <span className="w-(--varanda-control-height) flex-none" />
          )}
        </div>
      </div>
      {hasOptions && (
        // Kept while closed, so that the list of disks remembers those it already showed.
        <div id={optionsId} hidden={!isOpen}>
          <div className="flex flex-col gap-4 pt-1 pb-5">
            <FigureOptions choice={choice} onChange={change} />
            {kind === "disks" && isShown && <DiskFields server={server} onChange={onChange} />}
            {kind === "adapters" && isShown && (
              <AdapterFields server={server} onChange={onChange} />
            )}
          </div>
        </div>
      )}
    </li>
  );
}

type OptionsProps = {
  choice: FigureChoice;
  onChange: (values: Partial<FigureChoice>, action: string) => void;
};

function FigureOptions({ choice, onChange }: OptionsProps) {
  const { kind, label, shownAs } = choice;
  const { t } = useTranslation();
  const { styles, details } = figureOptions[kind];
  const isInParts = kind === "disks" || kind === "adapters";
  return (
    <>
      <InputField
        label={t("server.figureLabel")}
        help={isInParts ? t(`server.${kind}LabelHelp`) : undefined}
        value={label}
        // Each disk or adapter has a usual name of its own.
        placeholder={t(isInParts ? "server.diskNamePlaceholder" : `server.kinds.${kind}`)}
        maxLength={100}
        onChange={(event) => onChange({ label: event.target.value }, "label")}
      />
      <SelectField
        label={t("server.figureStyle")}
        help={kind === "adapters" ? t("server.adaptersStyleHelp") : undefined}
        value={shownAs ?? ""}
        onChange={({ target: { value } }) =>
          onChange({ shownAs: figureStyles.find((style) => style === value) ?? null }, "style")
        }
      >
        <option value="">{t("server.followsBlock")}</option>
        {styles.map((style) => (
          <option key={style} value={style}>
            {t(`server.styles.${style}`)}
          </option>
        ))}
      </SelectField>
      <fieldset>
        <legend className="varanda-label">{t("server.details")}</legend>
        {details.map((detail) => (
          <CheckboxField
            key={detail}
            label={t(`server.detailKinds.${detail}`)}
            checked={!choice.hiddenDetails.includes(detail)}
            onChange={(event) =>
              onChange(
                { hiddenDetails: withDetail(choice, detail, event.target.checked) },
                `detail ${detail}`,
              )
            }
          />
        ))}
      </fieldset>
    </>
  );
}

function DiskFields({ server, onChange }: ChoiceProps) {
  const { t } = useTranslation();
  const measures = useMeasures();
  // The Block is already asking, so this only listens.
  const { state, figures } = useServerReport(server, false);
  const systemDisk = t("server.figures.disk");
  return (
    <PartFields
      legend={t("server.kinds.disks")}
      help={state === "offline" ? t("server.disksOffline") : undefined}
      emptyHelp={t("server.disksHelp")}
      choices={server.disks}
      onChange={(disks, action) => onChange({ disks }, action)}
      parts={figures?.disks.map(({ id, name, amount, usedPercent }) => {
        const usualName = name ?? systemDisk;
        const label = amount
          ? t("server.diskUsage", {
              disk: usualName,
              size: measures.bytes(amount.totalBytes, 1000),
              percent: measures.percent(usedPercent),
            })
          : usualName;
        return { id, usualName, label };
      })}
      nameOf={(id) => nameOfDisk(id) ?? systemDisk}
    />
  );
}

function AdapterFields({ server, onChange }: ChoiceProps) {
  const { t } = useTranslation();
  const { state, figures } = useServerReport(server, false);
  const offlineHelp = state === "offline" ? "server.adaptersOffline" : undefined;
  const help = figures ? "server.adaptersMissing" : offlineHelp;
  return (
    <PartFields
      legend={t("server.adapters")}
      help={help && t(help)}
      emptyHelp={t(figures ? "server.adaptersMissing" : "server.adaptersHelp")}
      choices={server.adapters}
      onChange={(adapters, action) => onChange({ adapters }, action)}
      parts={figures?.adapters.map(({ id, name }) => ({ id, usualName: name, label: name }))}
      nameOf={(id) => id}
    />
  );
}

type PartFieldsProps = {
  legend: string;
  help: string | undefined;
  /** In place of everything, when there is nothing to choose from. */
  emptyHelp: string;
  choices: PartChoices;
  onChange: (choices: PartChoices, action: string) => void;
  /** Undefined while the server does not say which ones it has. */
  parts: { id: string; usualName: string; label: string }[] | undefined;
  /** For those that were saved, while the server does not say it. */
  nameOf: (id: string) => string;
};

/** Which disks or network adapters are shown, and under which name. */
function PartFields(props: PartFieldsProps) {
  const { legend, help, emptyHelp, choices, onChange, nameOf } = props;
  const { t } = useTranslation();
  const id = useId();
  // An entry is forgotten once nothing is chosen for it, and its row must not go with it.
  const [savedIds] = useState(() => new Set<string>());
  for (const choice of choices) savedIds.add(choice.id);
  const parts =
    props.parts ?? [...savedIds].map((id) => ({ id, usualName: nameOf(id), label: nameOf(id) }));
  const helpText = help && <HelpText>{help}</HelpText>;
  if (parts.length === 0) return props.parts || !help ? <HelpText>{emptyHelp}</HelpText> : helpText;
  return (
    <fieldset>
      <legend className="varanda-label">{legend}</legend>
      {helpText}
      <div className="flex flex-col gap-3">
        {parts.map((part) => {
          const choice = choices.find(({ id }) => id === part.id);
          const { name = "", isShown = true } = choice ?? {};
          const change = (values: Partial<PartChoices[number]>, action: string) =>
            onChange(withPart(choices, part.id, values), `${action} ${part.id}`);
          const descriptionId = `${id} ${part.id}`.replaceAll(/\s/g, "-");
          return (
            <div key={part.id}>
              <CheckboxField
                label={part.label}
                checked={isShown}
                onChange={(event) => change({ isShown: event.target.checked }, "show")}
              />
              {isShown && (
                <>
                  {/* Tells one field from another, as all of them are called the same. */}
                  <span id={descriptionId} hidden>
                    {part.usualName}
                  </span>
                  <InputField
                    label={t("server.diskName")}
                    aria-describedby={descriptionId}
                    value={name}
                    placeholder={t("server.diskNamePlaceholder")}
                    maxLength={100}
                    onChange={(event) => change({ name: event.target.value }, "name")}
                  />
                </>
              )}
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
