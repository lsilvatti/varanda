import {
  type Appearance,
  gradientStyles,
  imageFillModes,
  imageTypes,
  maximumImageBytes,
  type ThemeId,
  type ThemeRequest,
} from "@varanda/contract";
import { useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";
import { uploadImage } from "../api.ts";
import {
  Actions,
  Button,
  ChoiceField,
  Columns,
  ConfirmDialog,
  Dialog,
  FileField,
  Icon,
  InputField,
  SelectField,
  Tabs,
} from "../components/index.ts";
import { ErrorMessage } from "../shell/index.ts";
import { usualRadiusInPixels } from "../surface/surface.ts";
import { SurfaceFields } from "../surface/surface-fields.tsx";
import { ThemeColorField } from "../surface/theme-color-field.tsx";
import { builtInThemes, wallFor } from "../theme/built-in-themes.ts";
import { createPalette, type Look } from "../theme/palette.ts";
import { useAppearanceChange } from "../theme/use-appearance.ts";
import { isOnlySpaces } from "./names.ts";
import { SurfaceActions, useSurfaceChanges } from "./surface-actions.tsx";
import { type SurfaceTarget, surfaceTargets } from "./theme-options.ts";
import { ThemePreview } from "./theme-preview.tsx";

export type ThemeSource = { id: ThemeId; name: string; look: Look };

type Props = {
  title: string;
  name?: string;
  initialLook?: Look;
  /** What a new Theme can start from. Its look replaces `initialLook`. */
  sources?: ThemeSource[];
  initialSourceId?: ThemeId;
  request: (values: ThemeRequest) => Promise<Appearance>;
  onClose: () => void;
  /** Tells whether there are changes that leaving the screen would lose. */
  onChangedChange?: ((hasChanges: boolean) => void) | undefined;
};

const backgroundKinds = ["cobogo", "color", "gradient", "image"] as const;
const maximumGradientColors = 4;
const minimumGradientColors = 2;

export function ThemeForm({
  title,
  name = "",
  initialLook = builtInThemes.morning.look,
  sources,
  initialSourceId = "morning",
  request,
  onClose,
  onChangedChange,
}: Props) {
  const { t } = useTranslation();
  const formId = useId();
  const previewId = useId();
  const [start, setStart] = useState(() => ({
    id: initialSourceId,
    look: sources?.find(({ id }) => id === initialSourceId)?.look ?? initialLook,
  }));
  const [look, setLook] = useState(start.look);
  // While the background is this very one, nobody changed it, and it follows the color mode.
  const [defaultBackground, setDefaultBackground] = useState(start.look.background);
  const [pendingSource, setPendingSource] = useState<ThemeSource>();
  const [file, setFile] = useState<File>();
  const [imageError, setImageError] = useState<string>();
  const [themeName, setThemeName] = useState(name);
  const [stopIds, setStopIds] = useState(() => stopIdsOf(start.look));
  const hasLookChanges = file !== undefined || JSON.stringify(look) !== JSON.stringify(start.look);
  const hasChanges = hasLookChanges || themeName !== name;
  const [isAsking, setIsAsking] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [openTab, setOpenTab] = useState("palette");
  const [target, setTarget] = useState<SurfaceTarget>("header");
  const targetField = useRef<HTMLFieldSetElement>(null);
  const previewToggle = useRef<HTMLButtonElement>(null);
  const imageButton = useRef<HTMLButtonElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const hasBlankName = isOnlySpaces(themeName);
  const { background } = look;
  const isMissingImage = background.kind === "image" && background.url === "";
  const palette = createPalette(look);
  const update = (values: Partial<Look>) => setLook((current) => ({ ...current, ...values }));
  const surfaceChanges = useSurfaceChanges(look, setLook);

  // The address of a file that was only chosen, not uploaded, is taken back when it is replaced.
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setLook((current) => {
      const existing = current.background.kind === "image" ? current.background : undefined;
      return {
        ...current,
        background: {
          kind: "image",
          url,
          fill: existing?.fill ?? "cover",
          ...(existing?.color ? { color: existing.color } : {}),
        },
      };
    });
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    onChangedChange?.(hasChanges);
    return () => onChangedChange?.(false);
  }, [hasChanges, onChangedChange]);

  // The dialog would focus the tabs, which come first.
  useEffect(() => nameInput.current?.focus(), []);

  // Widening to desktop shows the full preview beside the form, so clear the phone toggle state.
  useEffect(() => {
    if (!isPreviewOpen || typeof window.matchMedia !== "function") return;
    const wide = window.matchMedia("(min-width: 40rem)");
    const closeIfWide = (event: MediaQueryListEvent) => {
      if (event.matches) setIsPreviewOpen(false);
    };
    wide.addEventListener("change", closeIfWide);
    return () => wide.removeEventListener("change", closeIfWide);
  }, [isPreviewOpen]);

  // Closed by the browser, which then returns the focus to where it was.
  const close = () => form.current?.closest("dialog")?.close();
  const cancel = () => (hasChanges ? setIsAsking(true) : close());
  const dismiss = () => {
    if (isPreviewOpen) {
      setIsPreviewOpen(false);
      previewToggle.current?.focus();
      return;
    }
    cancel();
  };

  const save = useAppearanceChange(async (themeName: string) =>
    request({ ...look, name: themeName, background: await toStored(background, file) }),
  );

  // The focus also brings the switcher into sight, wherever the fields were scrolled to. It can only
  // go there once the tab is open.
  function openTarget(chosen: SurfaceTarget) {
    flushSync(() => {
      setIsPreviewOpen(false);
      setOpenTab("surfaces");
      setTarget(chosen);
    });
    targetField.current?.querySelector<HTMLInputElement>(":checked")?.focus();
  }

  // Saving without an image does not submit the form, so the browser does not point at the hidden
  // input: the Background tab opens, the error shows under the picker and the picker takes the focus.
  function askForImage() {
    flushSync(() => {
      setOpenTab("background");
      setImageError(t("theme.imageRequired"));
    });
    imageButton.current?.focus();
  }

  function removeImage() {
    if (background.kind !== "image") return;
    setFile(undefined);
    setImageError(undefined);
    update({ background: { ...background, url: "" } });
  }

  function startFrom({ id, look }: ThemeSource) {
    setPendingSource(undefined);
    setStart({ id, look });
    setLook(look);
    setDefaultBackground(look.background);
    setStopIds(stopIdsOf(look));
    setFile(undefined);
    setImageError(undefined);
  }

  function chooseSource(id: string) {
    const source = sources?.find((source) => source.id === id);
    if (!source) return;
    if (hasLookChanges) setPendingSource(source);
    else startFrom(source);
  }

  function changeScheme(scheme: Look["scheme"]) {
    if (background !== defaultBackground) return update({ scheme });
    const adapted = wallFor(background, scheme);
    setDefaultBackground(adapted);
    update({ scheme, background: adapted });
  }

  function changeKind(kind: (typeof backgroundKinds)[number]) {
    setFile(undefined);
    setImageError(undefined);
    if (kind === start.look.background.kind) {
      setStopIds(stopIdsOf(start.look));
      const restored = wallFor(start.look.background, look.scheme);
      setDefaultBackground(restored);
      return update({ background: restored });
    }
    const baseColor =
      background.kind === "cobogo" || background.kind === "color"
        ? background.color
        : background.kind === "gradient"
          ? (background.colors[0] ?? palette.background)
          : (background.color ?? createPalette(start.look).background);
    if (kind === "image") return update({ background: { kind, url: "", fill: "cover" } });
    if (kind === "gradient") {
      setStopIds([0, 1]);
      return update({
        background: {
          kind,
          style: "linear",
          angleInDegrees: 135,
          colors: [baseColor, look.accentColor],
        },
      });
    }
    update({ background: { kind, color: baseColor } });
  }

  function updateCobogoOpening(band: 0 | 1 | 2, color: string) {
    if (background.kind !== "cobogo") return;
    const current: [string, string, string] = background.openingColors ?? [
      palette.openings[0][0],
      palette.openings[1][0],
      palette.openings[2][0],
    ];
    const next: [string, string, string] = [...current];
    next[band] = color;
    update({ background: { ...background, openingColors: next } });
  }

  return (
    <>
      <Dialog
        title={title}
        size="wide"
        className="[--dialog-scroll-top:5rem] sm:[--dialog-scroll-top:1rem]"
        onClose={onClose}
        onDismiss={dismiss}
        footer={
          <>
            <ErrorMessage error={save.error} />
            <Actions>
              <Button onClick={cancel}>{t("actions.cancel")}</Button>
              <Button
                type="submit"
                form={formId}
                variant="primary"
                disabled={save.isPending}
                onClick={(event) => {
                  if (!isMissingImage) return;
                  event.preventDefault();
                  askForImage();
                }}
              >
                {t("theme.save")}
              </Button>
            </Actions>
          </>
        }
      >
        <form
          ref={form}
          id={formId}
          onInvalidCapture={() => setIsPreviewOpen(false)}
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate(themeName, { onSuccess: onClose });
          }}
        >
          <Columns count={2} className="lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
            <Tabs
              label={t("theme.tabs.label")}
              openId={openTab}
              onOpenChange={setOpenTab}
              tabs={[
                {
                  id: "palette",
                  label: t("theme.tabs.palette"),
                  content: (
                    <>
                      <InputField
                        ref={nameInput}
                        label={t("theme.name")}
                        value={themeName}
                        onChange={(event) => setThemeName(event.target.value)}
                        error={hasBlankName ? t("fields.onlySpaces") : undefined}
                        maxLength={100}
                        required
                      />
                      {sources && (
                        <SelectField
                          label={t("theme.startFrom")}
                          value={start.id}
                          onChange={(event) => chooseSource(event.target.value)}
                        >
                          {sources.map((source) => (
                            <option key={source.id} value={source.id}>
                              {source.name}
                            </option>
                          ))}
                        </SelectField>
                      )}
                      <ChoiceField
                        label={t("theme.scheme")}
                        options={(["light", "dark"] as const).map((value) => ({
                          value,
                          label: t(`theme.schemes.${value}`),
                        }))}
                        value={look.scheme}
                        onChange={changeScheme}
                      />
                      <div className="flex flex-wrap gap-6">
                        <ThemeColorField
                          palette={palette}
                          label={t("theme.primaryColor")}
                          value={look.primaryColor}
                          onChange={(primaryColor) => update({ primaryColor })}
                        />
                        <ThemeColorField
                          palette={palette}
                          label={t("theme.accentColor")}
                          value={look.accentColor}
                          onChange={(accentColor) => update({ accentColor })}
                        />
                      </div>
                    </>
                  ),
                },
                {
                  id: "background",
                  label: t("theme.tabs.background"),
                  content: (
                    <>
                      <ChoiceField
                        label={t("theme.background")}
                        options={backgroundKinds.map((value) => ({
                          value,
                          label: t(`theme.backgrounds.${value}`),
                        }))}
                        value={background.kind}
                        onChange={changeKind}
                      />
                      {background.kind === "cobogo" && (
                        <>
                          <ThemeColorField
                            palette={palette}
                            label={t("theme.cobogoWallColor")}
                            value={background.color}
                            onChange={(color) => update({ background: { ...background, color } })}
                          />
                          <fieldset className="flex flex-col gap-2">
                            <legend className="varanda-label mb-1.5">
                              {t("theme.cobogoOpenings")}
                            </legend>
                            <div className="flex flex-wrap gap-4">
                              {(["cobogoTop", "cobogoMiddle", "cobogoBottom"] as const).map(
                                (label, band) => (
                                  <ThemeColorField
                                    palette={palette}
                                    key={label}
                                    label={t(`theme.${label}`)}
                                    value={
                                      background.openingColors?.[band] ??
                                      palette.openings[band as 0 | 1 | 2][0]
                                    }
                                    onChange={(color) =>
                                      updateCobogoOpening(band as 0 | 1 | 2, color)
                                    }
                                  />
                                ),
                              )}
                            </div>
                            {background.openingColors && (
                              <Button
                                variant="quiet"
                                className="self-start px-0"
                                onClick={() =>
                                  update({
                                    background: { kind: "cobogo", color: background.color },
                                  })
                                }
                              >
                                {t("theme.resetOpenings")}
                              </Button>
                            )}
                          </fieldset>
                        </>
                      )}
                      {background.kind === "color" && (
                        <ThemeColorField
                          palette={palette}
                          label={t("theme.backgroundColor")}
                          value={background.color}
                          onChange={(color) => update({ background: { ...background, color } })}
                        />
                      )}
                      {background.kind === "gradient" && (
                        <>
                          <ChoiceField
                            label={t("theme.gradientStyle")}
                            options={gradientStyles.map((value) => ({
                              value,
                              label: t(`theme.gradientStyles.${value}`),
                            }))}
                            value={background.style}
                            onChange={(style) => update({ background: { ...background, style } })}
                          />
                          {background.style === "linear" && (
                            <InputField
                              label={t("theme.gradientAngle", { value: background.angleInDegrees })}
                              type="range"
                              min={0}
                              max={360}
                              step={5}
                              value={background.angleInDegrees}
                              onChange={(event) =>
                                update({
                                  background: {
                                    ...background,
                                    angleInDegrees: Number(event.target.value),
                                  },
                                })
                              }
                            />
                          )}
                          <fieldset className="flex flex-col gap-3">
                            <legend className="varanda-label mb-1.5">
                              {t("theme.gradientColors")}
                            </legend>
                            <div className="flex flex-wrap items-start gap-4">
                              {background.colors.map((color, index) => (
                                <ThemeColorField
                                  key={stopIds[index]}
                                  palette={palette}
                                  label={t("theme.gradientColor", { number: index + 1 })}
                                  value={color}
                                  onChange={(next) =>
                                    update({
                                      background: {
                                        ...background,
                                        colors: background.colors.map((item, place) =>
                                          place === index ? next : item,
                                        ),
                                      },
                                    })
                                  }
                                  actions={
                                    background.colors.length > minimumGradientColors && (
                                      <Button
                                        shape="square"
                                        variant="quiet"
                                        aria-label={t("theme.removeGradientColor", {
                                          number: index + 1,
                                        })}
                                        onClick={() => {
                                          setStopIds((ids) =>
                                            ids.filter((_, place) => place !== index),
                                          );
                                          update({
                                            background: {
                                              ...background,
                                              colors: background.colors.filter(
                                                (_, place) => place !== index,
                                              ),
                                            },
                                          });
                                        }}
                                      >
                                        <Icon name="close" />
                                      </Button>
                                    )
                                  }
                                />
                              ))}
                            </div>
                            {background.colors.length < maximumGradientColors && (
                              <Button
                                className="self-start"
                                onClick={() => {
                                  const last = background.colors.at(-1) ?? look.accentColor;
                                  setStopIds((ids) => [...ids, Math.max(-1, ...ids) + 1]);
                                  update({
                                    background: {
                                      ...background,
                                      colors: [...background.colors, last],
                                    },
                                  });
                                }}
                              >
                                <Icon name="add" />
                                {t("theme.addGradientColor")}
                              </Button>
                            )}
                          </fieldset>
                        </>
                      )}
                      {background.kind === "image" && (
                        <>
                          <FileField
                            label={t("theme.image")}
                            help={t("theme.imageHelp")}
                            error={imageError}
                            buttonLabel={
                              background.url ? t("fields.replaceImage") : t("fields.chooseImage")
                            }
                            buttonRef={imageButton}
                            fileName={file?.name}
                            accept={imageTypes.join()}
                            required={isMissingImage}
                            actions={
                              !isMissingImage && (
                                <Button onClick={removeImage}>{t("theme.removeImage")}</Button>
                              )
                            }
                            onChange={(event) => {
                              const chosen = event.target.files?.[0];
                              if (
                                chosen &&
                                (!imageTypes.some((type) => type === chosen.type) ||
                                  chosen.size > maximumImageBytes)
                              ) {
                                event.target.value = "";
                                setImageError(t("errors.image-not-accepted"));
                                return;
                              }
                              setImageError(undefined);
                              setFile(chosen);
                            }}
                          />
                          <SelectField
                            label={t("theme.imageFill")}
                            help={t(`theme.imageFillHelps.${background.fill}`)}
                            value={background.fill}
                            onChange={(event) =>
                              update({
                                background: {
                                  ...background,
                                  fill: event.target.value as (typeof imageFillModes)[number],
                                },
                              })
                            }
                          >
                            {imageFillModes.map((mode) => (
                              <option key={mode} value={mode}>
                                {t(`theme.imageFills.${mode}`)}
                              </option>
                            ))}
                          </SelectField>
                          {(background.fill === "contain" || background.fill === "center") && (
                            <ThemeColorField
                              palette={palette}
                              label={t("theme.backgroundColor")}
                              value={background.color ?? palette.background}
                              onChange={(color) => update({ background: { ...background, color } })}
                            />
                          )}
                        </>
                      )}
                      {(background.kind === "cobogo" || background.kind === "image") && (
                        <InputField
                          label={t("theme.blur", { value: look.blurInPixels })}
                          type="range"
                          min={0}
                          max={40}
                          value={look.blurInPixels}
                          onChange={(event) => update({ blurInPixels: Number(event.target.value) })}
                        />
                      )}
                    </>
                  ),
                },
                {
                  id: "surfaces",
                  label: t("theme.tabs.surfaces"),
                  content: (
                    <>
                      <ChoiceField
                        ref={targetField}
                        label={t("theme.surfaceTarget")}
                        help={t("theme.surfaceTargetHelp")}
                        options={surfaceTargets.map((value) => ({
                          value,
                          label: t(`theme.surfaceTargets.${value}`),
                          mark:
                            Object.keys(look[`${value}Surface`]).length > 0
                              ? t("theme.surfaceChanged")
                              : undefined,
                        }))}
                        value={target}
                        onChange={setTarget}
                      />
                      <fieldset
                        key={target}
                        aria-label={t(`theme.${target}Surface`)}
                        className="flex min-w-0 flex-col gap-4"
                      >
                        <SurfaceFields
                          surface={look[`${target}Surface`]}
                          inherited={[]}
                          palette={palette}
                          usualRadius={
                            usualRadiusInPixels[target === "header" ? "headerPart" : "block"]
                          }
                          onChange={(surface, field) => {
                            const values = { [`${target}Surface`]: surface };
                            if (field !== "reset") return update(values);
                            const name = t(`theme.surfaceTargets.${target}`);
                            surfaceChanges.overwrite(values, t("theme.backToDefault", { name }));
                          }}
                        />
                      </fieldset>
                      <SurfaceActions look={look} target={target} changes={surfaceChanges} />
                    </>
                  ),
                },
              ]}
            />
            <div className="varanda-preview-bar" data-expanded={isPreviewOpen || undefined}>
              <div>
                <ThemePreview
                  id={previewId}
                  look={look}
                  detailed
                  expanded={isPreviewOpen}
                  selected={openTab === "surfaces" ? target : undefined}
                  onSelect={openTarget}
                />
              </div>
              <Button
                ref={previewToggle}
                aria-expanded={isPreviewOpen}
                aria-controls={previewId}
                onClick={() => setIsPreviewOpen((open) => !open)}
              >
                {t(isPreviewOpen ? "theme.preview.hide" : "theme.preview.show")}
                <Icon name={isPreviewOpen ? "up" : "down"} />
              </Button>
            </div>
          </Columns>
        </form>
      </Dialog>
      {/* Beside the dialog, so that its closing is not taken for the closing of the Theme. */}
      {isAsking && (
        <ConfirmDialog
          title={t("theme.confirmDiscard")}
          confirmLabel={t("actions.discard")}
          cancelLabel={t("leave.stay")}
          onCancel={() => setIsAsking(false)}
          onConfirm={close}
        />
      )}
      {pendingSource && (
        <ConfirmDialog
          title={t("theme.confirmDiscard")}
          confirmLabel={t("actions.discard")}
          cancelLabel={t("leave.stay")}
          onCancel={() => setPendingSource(undefined)}
          onConfirm={() => startFrom(pendingSource)}
        />
      )}
    </>
  );
}

const stopIdsOf = ({ background }: Look) =>
  background.kind === "gradient" ? background.colors.map((_, id) => id) : [0, 1];

async function toStored(
  background: Look["background"],
  file: File | undefined,
): Promise<ThemeRequest["background"]> {
  if (background.kind !== "image") return background;
  const { fill, color } = background;
  const options = color ? { fill, color } : { fill };
  // Without a new file, the address is still the one of the image already stored.
  if (!file) return { kind: "image", imageId: background.url.split("/").at(-1) ?? "", ...options };
  return { kind: "image", imageId: await uploadImage(file), ...options };
}
