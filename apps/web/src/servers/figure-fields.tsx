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
import { withDetail, withDisk, withFigureChoice } from "./server-changes.ts";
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
  return (
    <>
      <InputField
        label={t("server.figureLabel")}
        help={kind === "disks" ? t("server.disksLabelHelp") : undefined}
        value={label}
        // Each disk has a usual name of its own.
        placeholder={t(kind === "disks" ? "server.diskNamePlaceholder" : `server.kinds.${kind}`)}
        maxLength={100}
        onChange={(event) => onChange({ label: event.target.value }, "label")}
      />
      <SelectField
        label={t("server.figureStyle")}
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
  const id = useId();
  // The Block is already asking, so this only listens.
  const { state, figures } = useServerReport(server, false);
  // An entry is forgotten once nothing is chosen for it, and its row must not go with it.
  const [savedIds] = useState(() => new Set<string>());
  for (const disk of server.disks) savedIds.add(disk.id);
  const systemDisk = t("server.figures.disk");
  const disks = figures
    ? figures.disks.map(({ id, name, amount, usedPercent }) => {
        const usualName = name ?? systemDisk;
        const percent = measures.percent(usedPercent);
        const label = amount
          ? t("server.diskUsage", {
              disk: usualName,
              size: measures.bytes(amount.totalBytes, 1000),
              percent,
            })
          : usualName;
        return { id, usualName, label };
      })
    : [...savedIds].map((id) => {
        const usualName = nameOfDisk(id) ?? systemDisk;
        return { id, usualName, label: usualName };
      });
  const offlineHelp = state === "offline" && <HelpText>{t("server.disksOffline")}</HelpText>;
  if (disks.length === 0) return offlineHelp || <HelpText>{t("server.disksHelp")}</HelpText>;
  return (
    <fieldset>
      <legend className="varanda-label">{t("server.kinds.disks")}</legend>
      {offlineHelp}
      <div className="flex flex-col gap-3">
        {disks.map((disk) => {
          const choice = server.disks.find(({ id }) => id === disk.id);
          const { name = "", isShown = true } = choice ?? {};
          const change = (values: Partial<Server["disks"][number]>, action: string) =>
            onChange({ disks: withDisk(server.disks, disk.id, values) }, `${action} ${disk.id}`);
          const descriptionId = `${id} ${disk.id}`.replaceAll(/\s/g, "-");
          return (
            <div key={disk.id}>
              <CheckboxField
                label={disk.label}
                checked={isShown}
                onChange={(event) => change({ isShown: event.target.checked }, "show")}
              />
              {isShown && (
                <>
                  {/* Tells one field from another, as all of them are called the same. */}
                  <span id={descriptionId} hidden>
                    {disk.usualName}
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
