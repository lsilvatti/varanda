import { type CSSProperties, useState } from "react";
import { useTranslation } from "react-i18next";
import { ChoiceField, classes } from "../components/index.ts";
import { CobogoBlock } from "../shell/index.ts";
import {
  initialBackground,
  inkOn,
  meterVariables,
  resolveSurface,
  surfaceVariables,
} from "../surface/surface.ts";
import { symbolPatternOf } from "../theme/cobogo-block.ts";
import { contrast } from "../theme/color.ts";
import { createPalette, type Look, type Palette } from "../theme/palette.ts";
import { themeVariables } from "../theme/variables.ts";
import type { SurfaceTarget } from "./theme-options.ts";

type Props = {
  id?: string | undefined;
  look: Look;
  palette?: Palette | undefined;
  /** Shows sample text and buttons on wide screens (or when expanded on phones) so colors and Surface can be judged. */
  detailed?: boolean;
  /** Shows the full preview below 40rem instead of the compact strip. */
  expanded?: boolean;
  /** The part being styled, which is marked. */
  selected?: SurfaceTarget | undefined;
  /** Lets a click choose a part. The keyboard needs another way, because all of it is decorative. */
  onSelect?: (target: SurfaceTarget) => void;
};

/** Names of well-known services, the same in every language. */
const tiles = [
  { name: "Immich", status: "online" },
  { name: "Gitea", status: "online" },
  { name: "Pi-hole", status: "offline" },
] as const;

/** A small drawing of the page. It sets the variables of the Theme for itself alone. */
export function ThemePreview(props: Props) {
  const {
    id,
    look,
    palette = createPalette(look),
    detailed = false,
    expanded = false,
    selected,
    onSelect,
  } = props;
  const { t } = useTranslation();
  const [view, setView] = useState<"banners" | "tiles">("banners");
  const variables = themeVariables(look, palette);
  const headerSurface = surfaceVariables(resolveSurface(look.headerSurface), palette);
  const groupSurface = surfaceVariables(resolveSurface(look.groupSurface), palette);
  const serviceSurface = surfaceVariables(resolveSurface(look.serviceSurface), palette);
  // As the Page does for a Server: its bars are measured on the Surface and its track.
  const serverLook = resolveSurface(look.serverSurface);
  const serverSurface = {
    ...surfaceVariables(serverLook, palette),
    ...meterVariables(serverLook, palette),
  };
  const partProps = (target: SurfaceTarget) =>
    onSelect && {
      "data-surface": target,
      "data-selected": target === selected || undefined,
      onClick: () => onSelect(target),
    };
  const partClass = onSelect ? "varanda-preview-target" : "";
  // As a Group with a background of its own starts, which also changes what its Tiles stand on.
  const groupBackground = resolveSurface(look.groupSurface, initialBackground);
  const tileSurface = surfaceVariables(
    resolveSurface(look.serviceSurface),
    palette,
    inkOn(groupBackground, palette).behind,
  );
  /** A part of the Header, on a Surface of its own, as on the Page without a Header background. */
  const headerPart = (className: string) => ({
    className: classes(
      partClass,
      "varanda-surface flex h-11 items-center rounded-[var(--surface-radius,calc(var(--varanda-control-radius)+0.25rem))] px-3 text-[var(--surface-ink,var(--varanda-ink))]",
      className,
    ),
    style: headerSurface,
    ...partProps("header"),
  });
  const frameClass = detailed
    ? expanded
      ? "h-auto justify-start gap-3.5 p-4 [--preview-blur-divisor:2] sm:p-5"
      : "h-11 justify-center px-2.5 sm:h-auto sm:justify-start sm:gap-3.5 sm:p-5 sm:[--preview-blur-divisor:2]"
    : "h-32 justify-center gap-2 px-6";

  // Without a picked image there is no wallpaper to draw, so the frame says what to do.
  if (look.background.kind === "image" && look.background.url === "") {
    return (
      <span id={id} aria-hidden="true" className="varanda-preview-placeholder">
        {t("theme.imagePlaceholder")}
      </span>
    );
  }

  const drawing = (
    <span
      id={id}
      aria-hidden="true"
      style={variables as CSSProperties}
      className={`relative flex flex-col overflow-hidden rounded-xl border border-line bg-background text-ink ${frameClass}`}
    >
      <span
        className="absolute inset-[calc(var(--varanda-wallpaper-blur)*-1)]"
        style={{
          background: "var(--varanda-wallpaper)",
          // The compact drawing is about a quarter of the page; the detailed one is about half.
          filter: "blur(calc(var(--varanda-wallpaper-blur) / var(--preview-blur-divisor, 4)))",
          ...(look.background.kind === "cobogo" && { backgroundSize: "auto 100%" }),
        }}
      />
      <span
        className={`${partClass} varanda-surface relative flex items-center rounded-[var(--surface-radius,0.5rem)] ${detailed ? (expanded ? "hidden" : "gap-1.5 px-2 py-1 sm:hidden") : "gap-2 p-2"}`}
        style={serviceSurface}
        {...partProps("service")}
      >
        <span
          className={`flex-none bg-[var(--surface-icon,var(--varanda-accent))] ${detailed ? "size-4 rounded" : "size-6 rounded-md"}`}
        />
        <span className={`flex flex-1 flex-col ${detailed ? "gap-1" : "gap-1.5"}`}>
          <span className="h-1.5 w-3/5 rounded-full bg-[var(--surface-ink,var(--varanda-ink))]" />
          <span className="h-1 w-2/5 rounded-full bg-[var(--surface-muted,var(--varanda-muted))]" />
        </span>
        <span
          className={`flex-none bg-primary ${detailed ? "h-3 w-6 rounded" : "h-4 w-8 rounded-md"}`}
        />
      </span>
      {detailed && (
        <span className={`relative flex-col gap-3 ${expanded ? "flex" : "hidden sm:flex"}`}>
          <span className="flex items-center justify-between gap-3">
            <span {...headerPart("gap-2 font-bold text-sm")}>
              <CobogoBlock pattern={symbolPatternOf(look)} className="size-5 flex-none" />
              <span>Varanda</span>
            </span>
            <span {...headerPart("text-xs")}>
              <span className="text-[var(--surface-muted,var(--varanda-muted))]">
                {t("search.label")}
              </span>
            </span>
          </span>
          {view === "banners" ? (
            <span className="flex flex-col gap-2">
              <span
                className={`${partClass} varanda-plate varanda-surface font-semibold text-sm text-[var(--surface-ink,var(--varanda-ink))]`}
                style={groupSurface}
                {...partProps("group")}
              >
                {t("theme.preview.heading")}
              </span>
              <span
                className={`${partClass} varanda-surface flex flex-col gap-3 p-4`}
                style={serviceSurface}
                {...partProps("service")}
              >
                <span className="flex items-center gap-3">
                  <span className="flex size-10 flex-none items-center justify-center rounded-[min(var(--surface-radius,100vmax),var(--varanda-control-radius))] bg-[var(--surface-icon,var(--varanda-accent))] font-bold text-base text-[var(--surface-on-icon,var(--varanda-on-accent))]">
                    M
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="font-semibold text-base text-[var(--surface-ink,var(--varanda-ink))] leading-snug">
                      {t("theme.preview.service")}
                    </span>
                    <span className="text-[var(--surface-muted,var(--varanda-muted))] text-sm">
                      {t("theme.preview.status")}
                    </span>
                  </span>
                </span>
                <span className="text-[var(--surface-muted,var(--varanda-muted))] text-sm">
                  {t("theme.preview.description")}
                </span>
                <span className="flex flex-wrap items-center justify-end gap-2 border-[color-mix(in_srgb,currentColor_18%,transparent)] border-t pt-3">
                  <span className="inline-flex min-h-9 items-center rounded-[var(--varanda-control-radius)] border border-control bg-panel px-3.5 font-medium text-ink text-sm">
                    {t("actions.edit")}
                  </span>
                  <span className="inline-flex min-h-9 items-center rounded-[var(--varanda-control-radius)] border border-[color-mix(in_srgb,var(--surface-ink,transparent)_45%,transparent)] bg-primary px-3.5 font-semibold text-on-primary text-sm">
                    {t("theme.preview.open")}
                  </span>
                </span>
              </span>
            </span>
          ) : (
            <span className="relative isolate flex flex-col gap-2 p-3.5">
              <span
                className={`${partClass} varanda-group-background varanda-surface`}
                style={surfaceVariables(groupBackground, palette)}
                {...partProps("group")}
              />
              <span
                className={`${partClass} varanda-plate font-semibold text-sm`}
                {...partProps("group")}
              >
                {t("theme.preview.heading")}
              </span>
              <span className="grid grid-cols-3 gap-2.5">
                {tiles.map(({ name, status }) => (
                  <span
                    key={name}
                    data-shown-as="tile"
                    data-status={status}
                    className={`${partClass} varanda-service varanda-surface`}
                    style={tileSurface}
                    {...partProps("service")}
                  >
                    <span data-has-background className="varanda-service-icon">
                      {name[0]}
                    </span>
                    <span className="min-w-0 max-w-full">
                      <span className="varanda-service-name">{name}</span>
                      {status === "offline" && (
                        <span className="varanda-service-status block">
                          {t("status.offlineShort")}
                        </span>
                      )}
                    </span>
                  </span>
                ))}
              </span>
            </span>
          )}
          <span
            className={`${partClass} varanda-surface flex flex-col gap-2 p-3.5`}
            style={serverSurface}
            {...partProps("server")}
          >
            <span className="flex items-baseline justify-between gap-2 text-sm">
              <span className="font-semibold text-[var(--surface-ink,var(--varanda-ink))]">
                {t("theme.preview.server")}
              </span>
              <span className="font-semibold text-[var(--surface-ink,var(--varanda-ink))] tabular-nums">
                42%
              </span>
            </span>
            <span className="varanda-meter mt-0 block">
              <span className="block h-full w-2/5 rounded-[inherit] bg-[var(--surface-meter,var(--varanda-primary))]" />
            </span>
          </span>
        </span>
      )}
    </span>
  );

  if (!detailed) return drawing;
  return (
    <>
      {/* Outside the drawing, which is hidden from screen readers and the keyboard. */}
      <ChoiceField
        className={classes("mb-2 [&_legend]:sr-only", !expanded && "max-sm:hidden")}
        label={t("theme.preview.view")}
        options={(["banners", "tiles"] as const).map((value) => ({
          value,
          label: t(`theme.preview.views.${value}`),
        }))}
        value={view}
        onChange={setView}
      />
      {drawing}
    </>
  );
}

const calculatedRoles = ["panel", "field", "ink", "muted", "line", "control"] as const;

/** Read-only summary of the calculated palette tokens and text contrast ratios. */
export function CalculatedPalette({ palette }: { palette: Palette }) {
  const { t } = useTranslation();
  const pairs = [
    { key: "inkOnPanel", ratio: contrast(palette.ink, palette.panel) },
    { key: "mutedOnPanel", ratio: contrast(palette.muted, palette.panel) },
    { key: "onPrimary", ratio: contrast(palette.onPrimary, palette.primary) },
    { key: "onAccent", ratio: contrast(palette.onAccent, palette.accent) },
  ] as const;

  return (
    <section aria-label={t("theme.palette.title")} className="varanda-calculated-palette">
      <p className="font-medium text-muted text-xs">{t("theme.palette.title")}</p>
      <ul className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
        {calculatedRoles.map((role) => (
          <li
            key={role}
            className="flex min-w-0 items-center gap-2 rounded-[var(--varanda-control-radius)] border border-line bg-field px-2 py-1.5"
          >
            <div
              aria-hidden="true"
              className="size-4 flex-none rounded border border-line"
              style={{ backgroundColor: palette[role] }}
            />
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="truncate font-medium text-ink text-xs">
                {t(`theme.palette.colors.${role}`)}
              </span>
              <span className="wrap-anywhere font-mono text-muted text-[0.7rem]">
                {palette[role]}
              </span>
            </span>
          </li>
        ))}
      </ul>
      <p className="font-medium text-muted text-xs">{t("theme.palette.contrastTitle")}</p>
      <ul className="grid grid-cols-2 gap-1.5">
        {pairs.map(({ key, ratio }) => {
          const isAa = ratio >= 4.5;
          return (
            <li
              key={key}
              className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2 rounded-[var(--varanda-control-radius)] border border-line bg-field px-2 py-1 text-xs"
            >
              <span className="text-ink">{t(`theme.palette.pairs.${key}`)}</span>
              <span
                className={classes(
                  "flex-none font-medium tabular-nums",
                  isAa ? "text-muted" : "text-error",
                )}
              >
                {`${ratio.toFixed(1)}:1 ${t(isAa ? "theme.palette.aa" : "theme.palette.belowAa")}`}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
