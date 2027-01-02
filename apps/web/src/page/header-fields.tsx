import {
  groupsOf,
  type Header,
  type HeaderPart,
  type HeaderPartKind,
  type Page,
} from "@varanda/contract";
import { type ComponentProps, useId } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Link } from "react-router";
import {
  Button,
  CheckboxField,
  ChoiceField,
  Disclosure,
  HelpText,
  Icon,
  ItemList,
} from "../components/index.ts";
import { addressOf } from "../settings-address.ts";
import { headerLook } from "../surface/header-look.ts";
import { initialBackground, usualRadiusInPixels } from "../surface/surface.ts";
import { SurfaceFields } from "../surface/surface-fields.tsx";
import { useCurrentTheme } from "../theme/use-appearance.ts";
import { useReorder } from "../use-reorder.ts";
import { WeatherFields } from "../weather/weather-fields.tsx";
import { MoveButtons } from "./move-buttons.tsx";

type HeaderProps = {
  header: Header;
  /** The action tells which changes are undone together. */
  onChange: (values: Partial<Header>, action: string) => void;
  onChangePart: (kind: HeaderPartKind, values: Partial<HeaderPart>, action: string) => void;
  /** Called for every place passed on the way. */
  onDragPart: (kind: HeaderPartKind, to: number) => void;
  /** With the arrow keys or the buttons. */
  onMovePart: (kind: HeaderPartKind, to: number) => void;
  onSelectPart: (kind: HeaderPartKind) => void;
};

export function HeaderFields(props: HeaderProps) {
  const { header, onChange, onChangePart, onDragPart, onMovePart, onSelectPart } = props;
  const { t } = useTranslation();
  const theme = useCurrentTheme();
  const { look, palette } = theme;
  const { background } = headerLook(theme, header);
  const ofParts = headerLook(theme, { ...header, partSurface: {} }).partLevels;
  // What the Theme already has is left to it, also when turned off and on again.
  const usual = headerLook(theme, { ...header, background: undefined }).background;
  const backgroundWhenOn = usual
    ? undefined
    : { shape: "panel" as const, surface: initialBackground };
  const { draggedKey, handleOf } = useReorder(onDragPart, onMovePart);
  const helpId = useId();
  return (
    <>
      <ItemList aria-label={t("header.partList")}>
        {header.parts.map(({ kind, isShown }, index) => {
          const name = t(`header.parts.${kind}`);
          return (
            <li
              key={kind}
              data-place={index}
              data-dragged={kind === draggedKey || undefined}
              className="varanda-list-row flex-nowrap gap-0"
            >
              <Button
                shape="square"
                variant="quiet"
                className="varanda-grip"
                aria-label={t("actions.move", { name })}
                aria-describedby={helpId}
                {...handleOf(kind, index)}
              >
                <Icon name="grip" />
              </Button>
              <CheckboxField
                label={name}
                className="flex-1"
                checked={isShown}
                onChange={({ target: { checked } }) => {
                  onChangePart(kind, { isShown: checked }, "isShown");
                  // It shows nothing until there is a city.
                  if (kind === "weather" && checked && !header.weather.city) onSelectPart(kind);
                }}
              />
              <MoveButtons
                name={name}
                canMove={(offset) => header.parts[index + offset] !== undefined}
                onMove={(offset) => onMovePart(kind, index + offset)}
              />
              <Button
                shape="square"
                variant="quiet"
                aria-label={t("header.editPart", { name })}
                onClick={() => onSelectPart(kind)}
              >
                <Icon name="edit" />
              </Button>
            </li>
          );
        })}
      </ItemList>
      <HelpText id={helpId}>{t("header.orderHelp")}</HelpText>
      <div>
        <CheckboxField
          label={t("header.staysAtTop")}
          checked={header.staysAtTop}
          onChange={(event) => onChange({ staysAtTop: event.target.checked }, "staysAtTop")}
        />
        <HelpText>{t("header.staysAtTopHelp")}</HelpText>
      </div>
      <Disclosure
        label={t("header.background")}
        mark={header.background ? t("server.customized") : undefined}
      >
        <CheckboxField
          label={t("header.hasBackground")}
          checked={background !== null}
          onChange={(event) =>
            onChange(
              { background: event.target.checked ? backgroundWhenOn : null },
              "hasBackground",
            )
          }
        />
        {background && (
          <>
            <ChoiceField
              label={t("header.shape")}
              options={(["panel", "band"] as const).map((value) => ({
                value,
                label: t(`header.shapes.${value}`),
              }))}
              value={background.shape}
              onChange={(shape) => onChange({ background: { ...background, shape } }, "shape")}
            />
            <SurfaceFields
              surface={background.surface}
              inherited={[look.headerSurface]}
              palette={palette}
              // A band has no corners.
              usualRadius={background.shape === "band" ? null : usualRadiusInPixels.block}
              onChange={(surface, field) =>
                onChange({ background: { ...background, surface } }, `background ${field}`)
              }
            />
          </>
        )}
      </Disclosure>
      <Disclosure
        label={t("header.partSurface")}
        mark={Object.keys(header.partSurface).length > 0 ? t("server.customized") : undefined}
      >
        <SurfaceFields
          surface={header.partSurface}
          inherited={ofParts(undefined, header.partSurface)}
          palette={palette}
          usualRadius={usualRadiusInPixels.headerPart}
          onChange={(partSurface, field) => onChange({ partSurface }, `parts ${field}`)}
        />
      </Disclosure>
    </>
  );
}

type PartProps = {
  page: Page;
  part: HeaderPart;
  onChange: (values: Partial<HeaderPart>, action: string) => void;
  onChangeWeather: ComponentProps<typeof WeatherFields>["onChange"];
  onChooseShortcut: (serviceId: string, isShortcut: boolean) => void;
  onBack: () => void;
};

export function HeaderPartFields(props: PartProps) {
  const { page, part, onChange, onChangeWeather, onChooseShortcut, onBack } = props;
  const { t } = useTranslation();
  const theme = useCurrentTheme();
  const { palette } = theme;
  const { kind, isShown, surface } = part;
  return (
    <>
      <Button className="self-start" onClick={onBack}>
        <Icon name="back" />
        {t("header.allParts")}
      </Button>
      <CheckboxField
        label={t("header.isShown")}
        checked={isShown}
        onChange={(event) => onChange({ isShown: event.target.checked }, "isShown")}
      />
      {kind === "brand" && (
        <HelpText>
          <Trans
            i18nKey="header.brandHelp"
            components={{
              settings: <Link to={addressOf("general")} viewTransition className="underline" />,
            }}
          />
        </HelpText>
      )}
      {kind === "shortcuts" && <ShortcutFields page={page} onChoose={onChooseShortcut} />}
      {kind === "weather" && (
        <WeatherFields weather={page.header.weather} onChange={onChangeWeather} />
      )}
      <SurfaceFields
        surface={surface}
        inherited={headerLook(theme, page.header).partLevels(kind, surface)}
        palette={palette}
        usualRadius={usualRadiusInPixels.headerPart}
        onChange={(surface, field) => onChange({ surface }, `surface ${field}`)}
      />
    </>
  );
}

type ShortcutProps = { page: Page; onChoose: PartProps["onChooseShortcut"] };

function ShortcutFields({ page, onChoose }: ShortcutProps) {
  const { t } = useTranslation();
  const groups = groupsOf(page).filter(({ services }) => services.length > 0);
  if (groups.length === 0) return <HelpText>{t("header.noShortcutServices")}</HelpText>;
  return (
    <>
      <HelpText>{t("header.shortcutsHelp")}</HelpText>
      {groups.map(({ id, name, services }) => (
        <fieldset key={id}>
          <legend className="varanda-label">{name || t("group.new")}</legend>
          {services.map(({ id, name, isShortcut }) => (
            <CheckboxField
              key={id}
              label={name || t("service.new")}
              checked={isShortcut}
              onChange={(event) => onChoose(id, event.target.checked)}
            />
          ))}
        </fieldset>
      ))}
    </>
  );
}
