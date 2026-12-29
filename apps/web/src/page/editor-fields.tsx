import type { Group, Page, PageWidth, Service } from "@varanda/contract";
import { useTranslation } from "react-i18next";
import {
  Button,
  CheckboxField,
  ChoiceField,
  Disclosure,
  HelpText,
  InputField,
  SelectField,
} from "../components/index.ts";
import { IconField } from "../icons/icon-field.tsx";
import { initialBackground } from "../surface/surface.ts";
import { SurfaceFields } from "../surface/surface-fields.tsx";
import { useCurrentTheme } from "../theme/use-appearance.ts";
import { MoveButtons, type Moves } from "./move-buttons.tsx";
import { hasText, webAddress } from "./patterns.ts";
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
      <InputField
        label={t("group.name")}
        value={group.name}
        maxLength={100}
        pattern={hasText}
        required
        onChange={(event) => onChange({ name: event.target.value }, "name")}
      />
      <WidthSlider
        columns={group.columns}
        onChange={(columns) => onChange({ columns }, "columns")}
      />
      <MoveButtons {...moves} />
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
          onChange={({ target: { checked } }) =>
            // One surface behind the name is enough.
            onChange(
              { background: checked ? initialBackground : null, hasNameBackground: !checked },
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
      <Button disabled={hasServices} className="self-start" onClick={onDelete}>
        {t("group.delete")}
      </Button>
      {hasServices && <HelpText>{t("group.deleteHelp")}</HelpText>}
    </>
  );
}

type ServiceProps = {
  service: Service;
  groups: Group[];
  group: Group;
  onChange: (values: Partial<Service>, action: string) => void;
  moves: Moves;
  onChooseGroup: (groupId: string) => void;
  onDelete: () => void;
};

export function ServiceFields(props: ServiceProps) {
  const { service, groups, group, onChange, moves, onChooseGroup, onDelete } = props;
  const { t } = useTranslation();
  const { look, palette } = useCurrentTheme();
  return (
    <>
      <InputField
        label={t("service.name")}
        value={service.name}
        maxLength={100}
        pattern={hasText}
        required
        onChange={(event) => onChange({ name: event.target.value }, "name")}
      />
      <InputField
        label={t("service.link")}
        type="url"
        placeholder="http://"
        value={service.url}
        maxLength={2048}
        pattern={webAddress}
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
      <InputField
        label={t("service.checkAddress")}
        help={t("service.checkAddressHelp")}
        type="url"
        placeholder="http://"
        value={service.checkAddress ?? ""}
        maxLength={2048}
        pattern={webAddress}
        onChange={(event) => onChange({ checkAddress: event.target.value || null }, "checkAddress")}
      />
      <CheckboxField
        label={t("service.acceptsInvalidCertificate")}
        checked={service.acceptsInvalidCertificate}
        onChange={(event) =>
          onChange({ acceptsInvalidCertificate: event.target.checked }, "acceptsInvalidCertificate")
        }
      />
      <IconField service={service} onChange={onChange} />
      <Disclosure label={t("service.surface")}>
        <SurfaceFields
          surface={service.surface}
          inherited={[look.serviceSurface, group.serviceSurface]}
          palette={palette}
          onChange={(surface, field) => onChange({ surface }, `surface ${field}`)}
        />
      </Disclosure>
      <Button className="self-start" onClick={onDelete}>
        {t("service.delete")}
      </Button>
    </>
  );
}
