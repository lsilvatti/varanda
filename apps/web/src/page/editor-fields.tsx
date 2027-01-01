import {
  type Group,
  offeredSizes,
  type Page,
  type PageWidth,
  pageColumns,
  type Service,
} from "@varanda/contract";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import {
  Button,
  CheckboxField,
  ChoiceField,
  Disclosure,
  HelpText,
  Icon,
  SelectField,
} from "../components/index.ts";
import { IconField } from "../icons/icon-field.tsx";
import { IntegrationFields, ServiceSummaryCard } from "../integrations/integration-fields.tsx";
import { useServiceSizes } from "../integrations/use-service-sizes.ts";
import { initialBackground } from "../surface/surface.ts";
import { SurfaceFields } from "../surface/surface-fields.tsx";
import { useCurrentTheme } from "../theme/use-appearance.ts";
import { AddressField, NameField } from "./checked-fields.tsx";
import { CollapsibleField } from "./collapsible-field.tsx";
import { MoveButtons, type Moves } from "./move-buttons.tsx";
import { WidthSlider } from "./width-slider.tsx";

type PageProps = { page: Page; onChange: (width: PageWidth) => void };

export function PageFields({ page, onChange }: PageProps) {
  const { t } = useTranslation();
  return (
    <ChoiceField
      label={t("page.width")}
      help={t("page.widthHelp")}
      options={[
        { value: "normal", label: t("page.widths.normal") },
        { value: "wide", label: t("page.widths.wide") },
        { value: "full", label: t("page.widths.full") },
      ]}
      value={page.width}
      onChange={onChange}
    />
  );
}

type GroupProps = {
  group: Group;
  /** The action tells which changes are undone together. */
  onChange: (values: Partial<Group>, action: string) => void;
  moves: Moves;
  deleteHelpId?: string;
  onDelete?: () => void;
};

export function GroupFields({ group, onChange, moves, deleteHelpId, onDelete }: GroupProps) {
  const { t } = useTranslation();
  const ownDeleteHelpId = useId();
  const helpId = deleteHelpId ?? ownDeleteHelpId;
  const hasServices = group.services.length > 0;
  const { look, palette } = useCurrentTheme();
  const customized = t("server.customized");
  const isBackgroundCustomized = group.background !== null || !group.hasNameBackground;
  const isServicesSurfaceCustomized = Object.keys(group.serviceSurface).length > 0;
  return (
    <>
      <div className="varanda-panel-summary">
        <div className="varanda-panel-summary-head">
          <span className="varanda-catalog-icon" aria-hidden="true">
            <Icon name="group" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold leading-tight">{t("block.catalog.groupName")}</p>
            <p className="varanda-help">
              {t("group.serviceCount", { count: group.services.length })} ·{" "}
              {t("group.columns", { columns: group.columns, pageColumns })}
            </p>
          </div>
        </div>
      </div>
      <NameField
        label={t("group.name")}
        value={group.name}
        onChange={(event) => onChange({ name: event.target.value }, "name")}
      />
      <p className="varanda-panel-section">{t("block.positionAndWidth")}</p>
      <WidthSlider
        columns={group.columns}
        onChange={(columns) => onChange({ columns }, "columns")}
      />
      <MoveButtons {...moves} />
      <CollapsibleField block={group} onChange={onChange} />
      <Disclosure
        label={t("group.background")}
        mark={isBackgroundCustomized ? customized : undefined}
      >
        <CheckboxField
          label={t("group.hasNameBackground")}
          checked={group.hasNameBackground}
          onChange={(event) =>
            onChange({ hasNameBackground: event.target.checked }, "hasNameBackground")
          }
        />
        <CheckboxField
          label={t("group.hasBackground")}
          checked={group.background !== null}
          onChange={(event) =>
            onChange(
              { background: event.target.checked ? initialBackground : null },
              "hasBackground",
            )
          }
        />
        {group.background && (
          <SurfaceFields
            surface={group.background}
            inherited={[look.groupSurface]}
            palette={palette}
            onChange={(background, field) => onChange({ background }, `background ${field}`)}
          />
        )}
      </Disclosure>
      <Disclosure
        label={t("group.serviceSurface")}
        mark={isServicesSurfaceCustomized ? customized : undefined}
      >
        <SurfaceFields
          surface={group.serviceSurface}
          inherited={[look.serviceSurface]}
          palette={palette}
          onChange={(serviceSurface, field) => onChange({ serviceSurface }, `services ${field}`)}
        />
      </Disclosure>
      {onDelete && (
        <Button
          variant="subtle-danger"
          disabled={hasServices}
          aria-describedby={hasServices ? helpId : undefined}
          className="self-start"
          onClick={onDelete}
        >
          {t("group.delete")}
        </Button>
      )}
      {hasServices && <HelpText id={helpId}>{t("group.deleteHelp")}</HelpText>}
    </>
  );
}

const exampleAddress = "http://192.168.1.20:8096";

type ServiceProps = {
  service: Service;
  /** As it is on the server, which has its stored key. */
  saved: Service | undefined;
  groups: Group[];
  group: Group;
  onChange: (values: Partial<Service>, action: string) => void;
  moves: Moves;
  onChooseGroup: (groupId: string) => void;
  onChooseIntegration: () => void;
  onDelete?: () => void;
};

export function ServiceFields(props: ServiceProps) {
  const {
    service,
    saved,
    groups,
    group,
    onChange,
    moves,
    onChooseGroup,
    onChooseIntegration,
    onDelete,
  } = props;
  const { t } = useTranslation();
  const { look, palette } = useCurrentTheme();
  const customized = t("server.customized");
  const isSurfaceCustomized = Object.keys(service.surface).length > 0;
  return (
    <>
      <ServiceSummaryCard
        service={service}
        saved={saved}
        groupName={group.name || t("group.new")}
        onChange={onChange}
        onChooseIntegration={onChooseIntegration}
      />
      <p className="varanda-panel-section">{t("service.identity")}</p>
      <NameField
        label={t("service.name")}
        value={service.name}
        onChange={(event) => onChange({ name: event.target.value }, "name")}
      />
      <AddressField
        label={t("service.link")}
        example={exampleAddress}
        value={service.url}
        required
        onChange={(event) => onChange({ url: event.target.value }, "url")}
      />
      {service.integration && (
        <>
          <p className="varanda-panel-section">{t("integration.label")}</p>
          <IntegrationFields service={service} saved={saved} onChange={onChange} />
        </>
      )}
      <p className="varanda-panel-section">{t("service.connectionAndCheck")}</p>
      <CheckboxField
        label={t("service.isChecked")}
        checked={service.isChecked}
        onChange={(event) => onChange({ isChecked: event.target.checked }, "isChecked")}
      />
      {(service.isChecked || service.integration) && (
        <>
          <AddressField
            label={t("service.checkAddress")}
            help={t("service.checkAddressHelp")}
            example={exampleAddress}
            value={service.checkAddress ?? ""}
            onChange={(event) =>
              onChange({ checkAddress: event.target.value || null }, "checkAddress")
            }
          />
          <CheckboxField
            label={t("service.acceptsInvalidCertificate")}
            checked={service.acceptsInvalidCertificate}
            onChange={(event) =>
              onChange(
                { acceptsInvalidCertificate: event.target.checked },
                "acceptsInvalidCertificate",
              )
            }
          />
        </>
      )}
      <p className="varanda-panel-section">{t("service.displayAndPosition")}</p>
      <ChoiceField
        label={t("service.shownAs")}
        options={[
          { value: "banner", label: t("service.banner") },
          { value: "tile", label: t("service.tile") },
        ]}
        value={service.shownAs}
        onChange={(shownAs) => onChange({ shownAs }, "shownAs")}
      />
      <SizeField service={service} onChange={onChange} />
      <SelectField
        label={t("service.group")}
        value={group.id}
        onChange={(event) => onChooseGroup(event.target.value)}
      >
        {groups.map(({ id, name }) => (
          <option key={id} value={id}>
            {name || t("group.new")}
          </option>
        ))}
      </SelectField>
      <MoveButtons {...moves} />
      <IconField service={service} onChange={onChange} />
      <Disclosure label={t("service.surface")} mark={isSurfaceCustomized ? customized : undefined}>
        <SurfaceFields
          surface={service.surface}
          inherited={[look.serviceSurface, group.serviceSurface]}
          palette={palette}
          onChange={(surface, field) => onChange({ surface }, `surface ${field}`)}
        />
      </Disclosure>
      {onDelete && (
        <Button variant="subtle-danger" className="self-start" onClick={onDelete}>
          {t("service.delete")}
        </Button>
      )}
    </>
  );
}

/** Of a Banner that has more than one to choose from. */
function SizeField({ service, onChange }: Pick<ServiceProps, "service" | "onChange">) {
  const { t } = useTranslation();
  const { contentOf, sizeOf, automaticSizeOf } = useServiceSizes([service]);
  const content = contentOf(service);
  const sizes = offeredSizes(content);
  if (service.shownAs === "tile" || sizes.length < 2) return null;
  const shown = sizeOf(service);
  return (
    <SelectField
      label={t("service.size")}
      help={t(`service.sizeHelp.${service.size === null && content === "list" ? "list" : shown}`)}
      // A stored size that no longer fits stays until another is chosen, in case it fits again.
      value={service.size ? shown : ""}
      onChange={({ target }) =>
        onChange({ size: sizes.find((size) => size === target.value) ?? null }, "size")
      }
    >
      <option value="">
        {t("service.sizes.automatic", { size: t(`service.sizes.${automaticSizeOf(service)}`) })}
      </option>
      {sizes.map((size) => (
        <option key={size} value={size}>
          {t(`service.sizes.${size}`)}
        </option>
      ))}
    </SelectField>
  );
}
