import { useMutation } from "@tanstack/react-query";
import {
  type FigureKind,
  type Figures,
  figureStyles,
  historyInMinutes,
  maximumAlmostFullPercent,
  minimumAlmostFullPercent,
  pageColumns,
  type Server,
  type ServerTest,
  serverLayouts,
  serverTestRequestSchema,
  usualAlmostFullPercent,
} from "@varanda/contract";
import { type ReactNode, useId, useRef } from "react";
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
import { CatalogIcon } from "../icons/catalog-icon.tsx";
import { AddressField, NameField } from "../page/checked-fields.tsx";
import { CollapsibleField } from "../page/collapsible-field.tsx";
import { MoveButtons, type Moves } from "../page/move-buttons.tsx";
import { WidthSlider } from "../page/width-slider.tsx";
import { ErrorMessage } from "../shell/index.ts";
import { SurfaceFields } from "../surface/surface-fields.tsx";
import { useCurrentTheme } from "../theme/use-appearance.ts";
import { FigureFields } from "./figure-fields.tsx";
import { hasFigureChoices, withAddress } from "./server-changes.ts";
import { useShowFigures } from "./use-server-report.ts";

type Props = {
  server: Server;
  /** The action tells which changes are undone together. */
  onChange: (values: Partial<Server>, action: string) => void;
  moves: Moves;
  /** With the arrow keys or the buttons. */
  onMoveFigure: (kind: FigureKind, to: number) => void;
  /** Called for every place passed on the way. */
  onDragFigure: (kind: FigureKind, to: number) => void;
  onDelete?: () => void;
};

export function ServerFields(props: Props) {
  const { server, onChange, moves, onMoveFigure, onDragFigure, onDelete } = props;
  const { name, url, columns, surface, figuresShownAs, figureChoices, layout, almostFullPercent } =
    server;
  const { t } = useTranslation();
  const { look, palette } = useCurrentTheme();
  const { username, password } = server;
  const customized = t("server.customized");
  const isShownCustomized =
    hasFigureChoices(figureChoices) ||
    server.disks.length > 0 ||
    server.adapters.length > 0 ||
    almostFullPercent !== usualAlmostFullPercent;
  const hasAuth = Boolean(username) || password.kind !== "none";
  return (
    <>
      <div className="varanda-panel-summary">
        <div className="varanda-panel-summary-head">
          <CatalogIcon iconQuery="glances" fallback="server" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold leading-tight">{t("block.catalog.serverName")}</p>
            <p className="varanda-help">
              {t(`server.layouts.${layout}`)} · {t(`server.styles.${figuresShownAs}`)} ·{" "}
              {t("group.columns", { columns, pageColumns })}
            </p>
          </div>
        </div>
      </div>
      <NameField
        label={t("server.name")}
        value={name}
        onChange={(event) => onChange({ name: event.target.value }, "name")}
      />
      <AddressField
        label={t("fields.optional", { label: t("server.link") })}
        example="https://192.168.1.10:8006"
        value={url ?? ""}
        onChange={(event) => onChange({ url: event.target.value || null }, "url")}
      />
      <ServerConnectionFields
        server={server}
        onChange={onChange}
        afterAddress={
          <ServerAuthFields
            server={server}
            onChange={onChange}
            mark={hasAuth ? customized : undefined}
          />
        }
      />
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
      <ChoiceField
        label={t("server.layout")}
        options={serverLayouts.map((value) => ({ value, label: t(`server.layouts.${value}`) }))}
        value={layout}
        onChange={(layout) => onChange({ layout }, "layout")}
      />
      <Disclosure label={t("server.shown")} mark={isShownCustomized ? customized : undefined}>
        <FigureFields
          server={server}
          onChange={onChange}
          onMove={onMoveFigure}
          onDrag={onDragFigure}
        />
        <CheckboxField
          label={t("server.marksAlmostFull")}
          checked={almostFullPercent !== null}
          onChange={(event) =>
            onChange(
              { almostFullPercent: event.target.checked ? usualAlmostFullPercent : null },
              "marksAlmostFull",
            )
          }
        />
        {almostFullPercent !== null && (
          <InputField
            label={t("server.almostFullFrom", { value: almostFullPercent })}
            type="range"
            min={minimumAlmostFullPercent}
            max={maximumAlmostFullPercent}
            value={almostFullPercent}
            onChange={(event) =>
              onChange({ almostFullPercent: Number(event.target.value) }, "almostFullPercent")
            }
          />
        )}
      </Disclosure>
      <p className="varanda-panel-section">{t("block.positionAndWidth")}</p>
      <WidthSlider columns={columns} onChange={(columns) => onChange({ columns }, "columns")} />
      <MoveButtons {...moves} />
      <CollapsibleField block={server} onChange={onChange} />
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
      {onDelete && (
        <Button variant="subtle-danger" className="self-start" onClick={onDelete}>
          {t("server.delete")}
        </Button>
      )}
    </>
  );
}

/** Glances address, optional authentication, certificate toggle and live connection test. */
export function ServerConnectionFields({
  server,
  onChange,
  afterAddress,
}: {
  server: Server;
  onChange: (values: Partial<Server>, action: string) => void;
  afterAddress?: ReactNode;
}) {
  const { t } = useTranslation();
  const { address, acceptsInvalidCertificate } = server;
  return (
    <>
      <AddressField
        label={t("server.address")}
        help={t("server.addressHelp")}
        example="http://192.168.1.10:61208"
        value={address}
        required
        onChange={(event) => onChange(withAddress(server, event.target.value), "address")}
      />
      {afterAddress ?? <ServerAuthFields server={server} onChange={onChange} />}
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
    </>
  );
}

function ServerAuthFields({
  server,
  onChange,
  mark,
}: {
  server: Server;
  onChange: (values: Partial<Server>, action: string) => void;
  mark?: string | undefined;
}) {
  const { t } = useTranslation();
  const { username, password } = server;
  const passwordField = useRef<HTMLInputElement>(null);

  function removePassword() {
    // The button goes away with the password, and would take the focus with it.
    passwordField.current?.focus();
    onChange({ password: { kind: "none" } }, "noPassword");
  }

  return (
    <Disclosure label={t("server.login")} mark={mark}>
      <InputField
        label={t("server.username")}
        value={username}
        placeholder="glances"
        maxLength={100}
        autoComplete="off"
        onChange={(event) => onChange({ username: event.target.value }, "username")}
      />
      <InputField
        ref={passwordField}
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
        <Button className="self-start" onClick={removePassword}>
          {t(password.kind === "stored" ? "server.removePassword" : "server.noPassword")}
        </Button>
      )}
    </Disclosure>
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
        disabled={!request}
        isBusy={isPending}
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

function connectionSummary(figures: Figures, t: ReturnType<typeof useTranslation>["t"]): string {
  const resources = [
    figures.processor && t("server.kinds.processor"),
    figures.memory && t("server.kinds.memory"),
    figures.gpus.length > 0 && t("server.gpuCount", { count: figures.gpus.length }),
    figures.disks.length > 0 && t("server.diskCount", { count: figures.disks.length }),
    figures.adapters.length > 0 && t("server.adapterCount", { count: figures.adapters.length }),
  ].filter(Boolean);
  if (resources.length === 0) return t("server.connected");
  return t("server.connectedSummary", { resources: resources.join(", ") });
}
