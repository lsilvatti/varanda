import { useMutation } from "@tanstack/react-query";
import {
  type FigureKind,
  type Figures,
  figureKinds,
  figureStyles,
  historyInMinutes,
  nameOfDisk,
  type Server,
  type ServerTest,
  serverTestRequestSchema,
} from "@varanda/contract";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { testServer } from "../api.ts";
import {
  Button,
  CheckboxField,
  ChoiceField,
  Disclosure,
  ErrorText,
  HelpText,
  InputField,
} from "../components/index.ts";
import { AddressField, NameField } from "../page/checked-fields.tsx";
import { MoveButtons, type Moves } from "../page/move-buttons.tsx";
import { WidthSlider } from "../page/width-slider.tsx";
import { ErrorMessage } from "../shell/index.ts";
import { SurfaceFields } from "../surface/surface-fields.tsx";
import { useCurrentTheme } from "../theme/use-appearance.ts";
import { useMeasures } from "../use-measures.ts";
import { withAddress, withDisk } from "./server-changes.ts";
import { useServerReport, useShowFigures } from "./use-server-report.ts";

type Props = {
  server: Server;
  /** The action tells which changes are undone together. */
  onChange: (values: Partial<Server>, action: string) => void;
  moves: Moves;
  onDelete: () => void;
};

export function ServerFields({ server, onChange, moves, onDelete }: Props) {
  const {
    name,
    address,
    columns,
    surface,
    figuresShownAs,
    hiddenFigures,
    acceptsInvalidCertificate,
  } = server;
  const { t } = useTranslation();
  const { look, palette } = useCurrentTheme();
  const { username, password } = server;
  const customized = t("server.customized");
  return (
    <>
      <NameField
        label={t("server.name")}
        value={name}
        onChange={(event) => onChange({ name: event.target.value }, "name")}
      />
      <AddressField
        label={t("server.address")}
        help={t("server.addressHelp")}
        example="http://192.168.1.10:61208"
        value={address}
        required
        onChange={(event) => onChange(withAddress(server, event.target.value), "address")}
      />
      <Disclosure
        label={t("server.login")}
        mark={username || password.kind !== "none" ? customized : undefined}
      >
        <InputField
          label={t("server.username")}
          value={username}
          placeholder="glances"
          maxLength={100}
          autoComplete="off"
          onChange={(event) => onChange({ username: event.target.value }, "username")}
        />
        <InputField
          label={t("server.password")}
          help={t(`server.passwordHelp.${password.kind === "typed" ? "none" : password.kind}`)}
          type="password"
          value={password.kind === "typed" ? password.text : ""}
          placeholder={password.kind === "stored" ? "••••••••" : undefined}
          maxLength={200}
          autoComplete="new-password"
          onChange={({ target: { value: text } }) =>
            onChange({ password: text ? { kind: "typed", text } : { kind: "none" } }, "password")
          }
        />
        {(password.kind === "stored" || password.kind === "missing") && (
          <Button
            className="self-start"
            onClick={() => onChange({ password: { kind: "none" } }, "noPassword")}
          >
            {t(password.kind === "stored" ? "server.removePassword" : "server.noPassword")}
          </Button>
        )}
      </Disclosure>
      {/* Only https has a certificate. One already accepted stays in sight, to be undone. */}
      {(/^\s*https:/i.test(address) || acceptsInvalidCertificate) && (
        <CheckboxField
          label={t("service.acceptsInvalidCertificate")}
          checked={acceptsInvalidCertificate}
          onChange={(event) =>
            onChange(
              { acceptsInvalidCertificate: event.target.checked },
              "acceptsInvalidCertificate",
            )
          }
        />
      )}
      <ConnectionTest server={server} />
      <ChoiceField
        label={t("server.shownAs")}
        help={
          figuresShownAs === "history"
            ? t("server.historyHelp", { minutes: historyInMinutes })
            : undefined
        }
        options={figureStyles.map((value) => ({ value, label: t(`server.styles.${value}`) }))}
        value={figuresShownAs}
        onChange={(figuresShownAs) => onChange({ figuresShownAs }, "figuresShownAs")}
      />
      <Disclosure
        label={t("server.shown")}
        mark={hiddenFigures.length + server.disks.length > 0 ? customized : undefined}
      >
        <div>
          {figureKinds.map((kind) => (
            <CheckboxField
              key={kind}
              label={t(`server.kinds.${kind}`)}
              checked={!hiddenFigures.includes(kind)}
              onChange={(event) =>
                onChange(
                  { hiddenFigures: toggled(hiddenFigures, kind, !event.target.checked) },
                  `show ${kind}`,
                )
              }
            />
          ))}
        </div>
        {figureKinds.every((kind) => hiddenFigures.includes(kind)) && (
          <HelpText role="status">{t("server.allHidden")}</HelpText>
        )}
        {!hiddenFigures.includes("disks") && (
          <DiskFields key={server.id} server={server} onChange={onChange} />
        )}
      </Disclosure>
      <WidthSlider columns={columns} onChange={(columns) => onChange({ columns }, "columns")} />
      <MoveButtons {...moves} />
      <Disclosure
        label={t("service.surface")}
        mark={Object.keys(surface).length > 0 ? customized : undefined}
      >
        <SurfaceFields
          surface={surface}
          inherited={[look.serverSurface]}
          palette={palette}
          onChange={(surface, field) => onChange({ surface }, `surface ${field}`)}
        />
      </Disclosure>
      <Button variant="subtle-danger" className="self-start" onClick={onDelete}>
        {t("server.delete")}
      </Button>
    </>
  );
}

function ConnectionTest({ server }: { server: Server }) {
  const { t } = useTranslation();
  const helpId = useId();
  const showFigures = useShowFigures();
  const request = serverTestRequestSchema.safeParse(server).data;
  const { mutate, data, variables, isPending, error } = useMutation({
    mutationFn: testServer,
    // Under what was tested, which may no longer be what is typed.
    onSuccess: (result: ServerTest, tested) =>
      result.isReachable && showFigures(tested, result.figures),
  });
  // What was found is about what was tested, not about what was typed since.
  const isAboutThis = JSON.stringify(variables) === JSON.stringify(request);
  const result = isAboutThis ? data : undefined;
  return (
    <>
      <Button
        className="self-start"
        disabled={!request || isPending}
        aria-describedby={request ? undefined : helpId}
        onClick={() => request && mutate(request)}
      >
        {t(isPending ? "server.testing" : "server.test")}
      </Button>
      {!request && <HelpText id={helpId}>{t("server.testHelp")}</HelpText>}
      {result?.isReachable && <p role="status">{connectionSummary(result.figures, t)}</p>}
      {result?.isReachable === false && (
        <ErrorText>{t(`server.failures.${result.reason}`)}</ErrorText>
      )}
      {isAboutThis && <ErrorMessage error={error} />}
    </>
  );
}

function DiskFields({ server, onChange }: Pick<Props, "server" | "onChange">) {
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
    ? figures.disks.map(({ id, name, totalBytes, usedPercent }) => {
        const usualName = name ?? systemDisk;
        const size = measures.bytes(totalBytes, 1000);
        const percent = measures.percent(usedPercent);
        const label = t("server.diskUsage", { disk: usualName, size, percent });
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

const toggled = (kinds: FigureKind[], kind: FigureKind, isIncluded: boolean) =>
  isIncluded ? [...kinds, kind] : kinds.filter((other) => other !== kind);

function connectionSummary(figures: Figures, t: ReturnType<typeof useTranslation>["t"]): string {
  const resources = [
    figures.processor && t("server.kinds.processor"),
    figures.memory && t("server.kinds.memory"),
    figures.gpus.length > 0 && t("server.gpuCount", { count: figures.gpus.length }),
    figures.disks.length > 0 && t("server.diskCount", { count: figures.disks.length }),
  ].filter(Boolean);
  if (resources.length === 0) return t("server.connected");
  return t("server.connectedSummary", { resources: resources.join(", ") });
}
