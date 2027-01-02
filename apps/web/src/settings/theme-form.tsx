import { useMutation } from "@tanstack/react-query";
import {
  type Appearance,
  type CobogoPattern,
  cobogoPatterns,
  defaultCobogoPattern,
  imageFillModes,
  imageTypes,
  maximumImageBytes,
  maximumOverlayOpacityInPercent,
  type ThemeId,
  type ThemeRequest,
} from "@varanda/contract";
import { useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";
import { updateTheme, uploadImage } from "../api.ts";
import {
  Actions,
  Button,
  CheckboxField,
  ChoiceField,
  ConfirmDialog,
  Dialog,
  FileField,
  Icon,
  InputField,
  SelectField,
  Tabs,
} from "../components/index.ts";
import { startHistory } from "../history.ts";
import { CobogoBlock, ErrorMessage, HistoryButtons } from "../shell/index.ts";
import { usualRadiusInPixels } from "../surface/surface.ts";
import { SurfaceFields } from "../surface/surface-fields.tsx";
import { ThemeColorField } from "../surface/theme-color-field.tsx";
import { builtInThemes, wallFor } from "../theme/built-in-themes.ts";
import { symbolPatternOf } from "../theme/cobogo-block.ts";
import { createPalette, type Look } from "../theme/palette.ts";
import { useAppearanceChange } from "../theme/use-appearance.ts";
import { settlingWith, useHistory } from "../use-history.ts";
import { GradientFields } from "./gradient-fields.tsx";
import { isOnlySpaces } from "./names.ts";
import { SurfaceActions, useSurfaceChanges } from "./surface-actions.tsx";
import { type SurfaceTarget, surfaceTargets } from "./theme-options.ts";
import { CalculatedPalette, ThemePreview } from "./theme-preview.tsx";

export type ThemeSource = { id: ThemeId; name: string; look: Look };

/** Everything that Undo takes back. */
type Draft = {
  name: string;
  look: Look;
  /** What the Theme starts from, against which changes are told. */
  start: { id: ThemeId; look: Look };
  /** While the background is this very one, nobody changed it, and it follows the color mode. */
  defaultBackground: Look["background"];
  /** Tell the colors of a gradient apart, also when one is removed. */
  stopIds: number[];
};

type Props = {
  title: string;
  name?: string;
  initialLook?: Look;
  /** What a new Theme can start from. Its look replaces `initialLook`. */
  sources?: ThemeSource[];
  initialSourceId?: ThemeId;
  request: (values: ThemeRequest) => Promise<Appearance>;
  /** For a new Theme that can also be chosen at once. */
  choose?: ((id: ThemeId) => Promise<unknown>) | undefined;
  onClose: () => void;
  /** Tells whether there are changes that leaving the screen would lose. */
  onChangedChange?: ((hasChanges: boolean) => void) | undefined;
};

/** Dark enough to be noticed when it is turned on, with the image still in sight. */
const initialOverlay = { color: "#000000", opacityInPercent: 40 };

const backgroundKinds = ["cobogo", "color", "gradient", "image"] as const;

export function ThemeForm({
  title,
  name = "",
  initialLook = builtInThemes.morning.look,
  sources,
  initialSourceId = "morning",
  request,
  choose,
  onClose,
  onChangedChange,
}: Props) {
  const { t } = useTranslation();
  const formId = useId();
  const previewId = useId();
  const form = useRef<HTMLFormElement>(null);
  const history = useHistory(
    () => {
      const look = sources?.find(({ id }) => id === initialSourceId)?.look ?? initialLook;
      return startHistory<Draft>({ name, ...startedFrom({ id: initialSourceId, look }) });
    },
    () => form.current?.closest("dialog"),
  );
  const { name: themeName, look, start, defaultBackground, stopIds } = history.present;
  const [pendingSource, setPendingSource] = useState<ThemeSource>();
  // Chosen but not uploaded, by the address that stands for each in the look. Kept until the editor
  // closes, because Undo and Redo can bring any of them back.
  const [files] = useState(() => new Map<string, File>());
  const [imageError, setImageError] = useState<{ text: string; of: Look["background"] }>();
  const hasLookChanges = !isSame(look, start.look);
  /** The new Theme once saved, if choosing it failed. Saving again must not create another. */
  const [created, setCreated] = useState<{ id: ThemeId; name: string; look: Look }>();
  const hasChanges = created
    ? themeName !== created.name || !isSame(look, created.look)
    : hasLookChanges || themeName !== name;
  const [isAsking, setIsAsking] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [openTab, setOpenTab] = useState("palette");
  const [target, setTarget] = useState<SurfaceTarget>("header");
  const targetField = useRef<HTMLFieldSetElement>(null);
  const previewToggle = useRef<HTMLButtonElement>(null);
  const imageButton = useRef<HTMLButtonElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const hasBlankName = isOnlySpaces(themeName);
  const { background } = look;
  const file = background.kind === "image" ? files.get(background.url) : undefined;
  // It is about one background, and would keep any other from being saved.
  if (imageError && imageError.of !== background) setImageError(undefined);
  const isMissingImage = background.kind === "image" && background.url === "";
  const palette = createPalette(look);
  /** Changes with the same action in a row are one step of Undo. What changes nothing is none. */
  const change = (values: Partial<Draft>, action?: string) =>
    history.change((current) => {
      const next = { ...current, ...values };
      return isSame(next, current) ? current : next;
    }, action);
  const update = (values: Partial<Look>, action?: string) =>
    change({ look: { ...look, ...values } }, action);
  const surfaceChanges = useSurfaceChanges(look, (look) => change({ look }), history.undo);

  useEffect(
    () => () => {
      for (const url of files.keys()) URL.revokeObjectURL(url);
    },
    [files],
  );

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

  const save = useAppearanceChange(async (name: string) => {
    const values = { ...look, name, background: await toStored(background, file) };
    return created ? updateTheme(created.id, values) : request(values);
  });
  const choice = useMutation({ mutationFn: async (id: ThemeId) => choose?.(id) });
  const isSaving = save.isPending || choice.isPending;

  function submit(isToBeChosen: boolean) {
    if (isSaving) return;
    choice.reset();
    const finish = (id: ThemeId) =>
      isToBeChosen ? choice.mutate(id, { onSuccess: onClose }) : onClose();
    if (created && !hasChanges) return finish(created.id);
    save.mutate(themeName, {
      onSuccess: ({ themes }) => {
        if (!isToBeChosen) return onClose();
        // The server adds a new Theme after the others.
        const id = created?.id ?? themes.at(-1)?.id;
        if (!id) return onClose();
        setCreated({ id, name: themeName, look });
        finish(id);
      },
    });
  }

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
      setImageError({ text: t("theme.imageRequired"), of: background });
    });
    imageButton.current?.focus();
  }

  // Not a submit button, so that Enter keeps only saving.
  function saveAndChoose() {
    if (isMissingImage) return askForImage();
    if (form.current?.reportValidity()) submit(true);
  }

  function chooseImage(chosen: File) {
    if (background.kind !== "image") return;
    if (!imageTypes.some((type) => type === chosen.type) || chosen.size > maximumImageBytes) {
      setImageError({ text: t("errors.image-not-accepted"), of: background });
      return;
    }
    const url = URL.createObjectURL(chosen);
    files.set(url, chosen);
    update({ background: { ...background, url } });
  }

  function removeImage() {
    if (background.kind !== "image") return;
    update({ background: { ...background, url: "" } });
  }

  function changeOverlay(isShown: boolean) {
    if (background.kind !== "image") return;
    const { overlay: _overlay, ...image } = background;
    update({ background: isShown ? { ...image, overlay: initialOverlay } : image });
  }

  function updateOverlay(values: Partial<typeof initialOverlay>, action: string) {
    if (background.kind !== "image" || !background.overlay) return;
    const overlay = { ...background.overlay, ...values };
    update({ background: { ...background, overlay } }, action);
  }

  function startFrom({ id, look }: ThemeSource) {
    setPendingSource(undefined);
    change(startedFrom({ id, look }));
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
    change({ look: { ...look, scheme, background: adapted }, defaultBackground: adapted });
  }

  function changeKind(kind: (typeof backgroundKinds)[number]) {
    if (kind === start.look.background.kind) {
      const restored = wallFor(start.look.background, look.scheme);
      return change({
        look: { ...look, background: restored },
        defaultBackground: restored,
        stopIds: stopIdsOf(start.look),
      });
    }
    const baseColor =
      background.kind === "cobogo" || background.kind === "color"
        ? background.color
        : background.kind === "gradient"
          ? (background.colors[0] ?? palette.background)
          : (background.color ?? createPalette(start.look).background);
    if (kind === "image") return update({ background: { kind, url: "", fill: "cover" } });
    if (kind === "gradient") {
      const colors = [baseColor, look.accentColor];
      return change({
        look: { ...look, background: { kind, style: "linear", angleInDegrees: 135, colors } },
        stopIds: [0, 1],
      });
    }
    update({ background: { kind, color: baseColor } });
  }

  // The default one is left out, so that going back to it is no change. Nor does a pattern keep an
  // unchanged wall from following the color mode, because it says nothing about colors.
  function changePattern(pattern: CobogoPattern) {
    if (background.kind !== "cobogo") return;
    const { pattern: _pattern, ...wall } = background;
    const next = pattern === defaultCobogoPattern ? wall : { ...wall, pattern };
    change({
      look: { ...look, background: next },
      defaultBackground: background === defaultBackground ? next : defaultBackground,
    });
  }

  function resetOpenings() {
    if (background.kind !== "cobogo") return;
    const { openingColors: _openingColors, ...wall } = background;
    update({ background: wall });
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
    update({ background: { ...background, openingColors: next } }, `opening ${band}`);
  }

  return (
    <>
      <Dialog
        title={title}
        size="wide"
        tools={<HistoryButtons undo={history.undo} redo={history.redo} step={history.step} />}
        className="[--dialog-scroll-top:5rem] sm:[--dialog-scroll-top:1rem]"
        onClose={onClose}
        onDismiss={dismiss}
        footer={
          <>
            <ErrorMessage error={save.error} />
            <ErrorMessage error={choice.error} done={t("theme.savedNotUsed")} />
            <Actions>
              <Button onClick={cancel}>{t("actions.cancel")}</Button>
              {choose && (
                <Button isBusy={isSaving} onClick={saveAndChoose}>
                  {t("theme.saveAndUse")}
                </Button>
              )}
              <Button
                type="submit"
                form={formId}
                variant="primary"
                isBusy={isSaving}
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
          {...settlingWith(history.settle)}
          onInvalidCapture={() => setIsPreviewOpen(false)}
          onSubmit={(event) => {
            event.preventDefault();
            submit(false);
          }}
        >
          {/* The preview beside the fields. It follows the window, as the dialog does. */}
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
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
                        onChange={(event) => change({ name: event.target.value }, "name")}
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
                          onChange={(primaryColor) => update({ primaryColor }, "primary color")}
                        />
                        <ThemeColorField
                          palette={palette}
                          label={t("theme.accentColor")}
                          value={look.accentColor}
                          onChange={(accentColor) => update({ accentColor }, "accent color")}
                        />
                      </div>
                      <CalculatedPalette palette={palette} />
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
                          <ChoiceField
                            label={t("theme.cobogoPattern")}
                            help={t("theme.cobogoPatternHelp")}
                            options={cobogoPatterns.map((value) => ({
                              value,
                              label: t(`theme.cobogoPatterns.${value}`),
                              picture: (
                                <CobogoBlock
                                  pattern={value}
                                  className="size-12 flex-none"
                                  colors={{
                                    block: background.color,
                                    openings: palette.openings[0][0],
                                  }}
                                />
                              ),
                            }))}
                            value={symbolPatternOf(look)}
                            onChange={changePattern}
                          />
                          <ThemeColorField
                            palette={palette}
                            label={t("theme.cobogoWallColor")}
                            value={background.color}
                            onChange={(color) =>
                              update({ background: { ...background, color } }, "background color")
                            }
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
                                onClick={resetOpenings}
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
                          onChange={(color) =>
                            update({ background: { ...background, color } }, "background color")
                          }
                        />
                      )}
                      {background.kind === "gradient" && (
                        <GradientFields
                          background={background}
                          stopIds={stopIds}
                          palette={palette}
                          onChange={({ background, stopIds }, action) =>
                            change({ look: { ...look, background }, stopIds }, action)
                          }
                        />
                      )}
                      {background.kind === "image" && (
                        <>
                          <FileField
                            label={t("theme.image")}
                            help={t("theme.imageHelp")}
                            error={imageError?.text}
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
                              // So that the same file can be chosen again after an Undo.
                              event.target.value = "";
                              if (chosen) chooseImage(chosen);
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
                              onChange={(color) =>
                                update({ background: { ...background, color } }, "background color")
                              }
                            />
                          )}
                          <CheckboxField
                            label={t("theme.dimImage")}
                            checked={background.overlay !== undefined}
                            onChange={(event) => changeOverlay(event.target.checked)}
                          />
                          {background.overlay && (
                            <>
                              <ThemeColorField
                                palette={palette}
                                label={t("theme.overlayColor")}
                                value={background.overlay.color}
                                onChange={(color) => updateOverlay({ color }, "overlay color")}
                              />
                              <InputField
                                label={t("theme.overlayOpacity", {
                                  value: background.overlay.opacityInPercent,
                                })}
                                type="range"
                                min={0}
                                max={maximumOverlayOpacityInPercent}
                                step={5}
                                value={background.overlay.opacityInPercent}
                                onChange={(event) =>
                                  updateOverlay(
                                    { opacityInPercent: Number(event.target.value) },
                                    "overlay opacity",
                                  )
                                }
                              />
                            </>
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
                          onChange={(event) =>
                            update({ blurInPixels: Number(event.target.value) }, "blur")
                          }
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
                            if (field !== "reset") return update(values, `${target} ${field}`);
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
          </div>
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

const isSame = (one: object, other: object) => JSON.stringify(one) === JSON.stringify(other);

/** A look as its source has it, without changes. */
const startedFrom = (start: Draft["start"]) => ({
  start,
  look: start.look,
  defaultBackground: start.look.background,
  stopIds: stopIdsOf(start.look),
});

const stopIdsOf = ({ background }: Look) =>
  background.kind === "gradient" ? background.colors.map((_, id) => id) : [0, 1];

async function toStored(
  background: Look["background"],
  file: File | undefined,
): Promise<ThemeRequest["background"]> {
  if (background.kind !== "image") return background;
  const { url, ...options } = background;
  // Without a new file, the address is still the one of the image already stored.
  const imageId = file ? await uploadImage(file) : (url.split("/").at(-1) ?? "");
  return { ...options, imageId };
}
