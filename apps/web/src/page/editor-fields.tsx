import type { Group, Page, PageWidth, Service } from "@varanda/contract";
import { useTranslation } from "react-i18next";
import {
  Button,
  CheckboxField,
  ChoiceField,
  Disclosure,
  HelpText,
  SelectField,
} from "../components/index.ts";
import { IconField } from "../icons/icon-field.tsx";
import { IntegrationFields, IntegrationPicker } from "../integrations/integration-fields.tsx";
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
  onDelete: () => void;
};

export function GroupFields({ group, onChange, moves, onDelete }: GroupProps) {
  const { t } = useTranslation();
  const hasServices = group.services.length > 0;
  const { look, palette } = useCurrentTheme();
  return (
    <>
      <NameField
        label={t("group.name")}
        value={group.name}
        onChange={(event) => onChange({ name: event.target.value }, "name")}
      />
      <WidthSlider
        columns={group.columns}
        onChange={(columns) => onChange({ columns }, "columns")}
      />
      <MoveButtons {...moves} />
      <CollapsibleField block={group} onChange={onChange} />
      <Disclosure label={t("group.background")}>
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
      <Disclosure label={t("group.serviceSurface")}>
        <SurfaceFields
          surface={group.serviceSurface}
          inherited={[look.serviceSurface]}
          palette={palette}
          onChange={(serviceSurface, field) => onChange({ serviceSurface }, `services ${field}`)}
        />
      </Disclosure>
      <Button
        variant="subtle-danger"
        disabled={hasServices}
        className="self-start"
        onClick={onDelete}
      >
        {t("group.delete")}
      </Button>
      {hasServices && <HelpText>{t("group.deleteHelp")}</HelpText>}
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
  onDelete: () => void;
};

export function ServiceFields(props: ServiceProps) {
  const { service, saved, groups, group, onChange, moves, onChooseGroup, onDelete } = props;
  const { t } = useTranslation();
  const { look, palette } = useCurrentTheme();
  return (
    <>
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
      <ChoiceField
        label={t("service.shownAs")}
        options={[
          { value: "banner", label: t("service.banner") },
          { value: "tile", label: t("service.tile") },
        ]}
        value={service.shownAs}
        onChange={(shownAs) => onChange({ shownAs }, "shownAs")}
      />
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
      <CheckboxField
        label={t("service.isChecked")}
        checked={service.isChecked}
        onChange={(event) => onChange({ isChecked: event.target.checked }, "isChecked")}
      />
      <IntegrationPicker service={service} saved={saved} onChange={onChange} />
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
      <IntegrationFields service={service} saved={saved} onChange={onChange} />
      <IconField service={service} onChange={onChange} />
      <Disclosure label={t("service.surface")}>
        <SurfaceFields
          surface={service.surface}
          inherited={[look.serviceSurface, group.serviceSurface]}
          palette={palette}
          onChange={(surface, field) => onChange({ surface }, `surface ${field}`)}
        />
      </Disclosure>
      <Button variant="subtle-danger" className="self-start" onClick={onDelete}>
        {t("service.delete")}
      </Button>
    </>
  );
}
