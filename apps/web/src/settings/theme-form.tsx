import { type Appearance, imageTypes, type ThemeRequest } from "@varanda/contract";
import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { uploadImage } from "../api.ts";
import {
  Actions,
  Button,
  Columns,
  Dialog,
  Disclosure,
  InputField,
  SelectField,
} from "../components/index.ts";
import { ErrorMessage } from "../shell/index.ts";
import { SurfaceFields } from "../surface/surface-fields.tsx";
import { builtInThemes } from "../theme/built-in-themes.ts";
import { createPalette, type Look } from "../theme/palette.ts";
import { useAppearanceChange } from "../theme/use-appearance.ts";
import { isOnlySpaces } from "./names.ts";
import { ThemePreview } from "./theme-preview.tsx";

type Props = {
  title: string;
  name?: string;
  initialLook?: Look;
  request: (values: ThemeRequest) => Promise<Appearance>;
  onClose: () => void;
};

const backgroundKinds = ["cobogo", "color", "image"] as const;

export function ThemeForm({
  title,
  name = "",
  initialLook = builtInThemes.morning.look,
  request,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const formId = useId();
  const [look, setLook] = useState(initialLook);
  const [file, setFile] = useState<File>();
  const [themeName, setThemeName] = useState(name);
  const hasBlankName = isOnlySpaces(themeName);
  const { background } = look;
  const update = (values: Partial<Look>) => setLook((current) => ({ ...current, ...values }));

  // The address of a file that was only chosen, not uploaded, is taken back when it is replaced.
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setLook((current) => ({ ...current, background: { kind: "image", url } }));
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const save = useAppearanceChange(async (themeName: string) =>
    request({ ...look, name: themeName, background: await toStored(background, file) }),
  );

  function changeKind(kind: (typeof backgroundKinds)[number]) {
    setFile(undefined);
    if (kind === initialLook.background.kind) return update({ background: initialLook.background });
    if (kind === "image") return update({ background: { kind, url: "" } });
    // Kept while switching between the wall and a plain color.
    const color =
      background.kind === "image" ? createPalette(initialLook).background : background.color;
    update({ background: { kind, color } });
  }

  return (
    <Dialog
      title={title}
      size="large"
      className="[--dialog-scroll-top:12rem] sm:[--dialog-scroll-top:1rem]"
      onClose={onClose}
      footer={
        <>
          <ErrorMessage error={save.error} />
          <Actions>
            <Button onClick={onClose}>{t("actions.cancel")}</Button>
            <Button
              type="submit"
              form={formId}
              variant="primary"
              disabled={save.isPending || hasBlankName}
            >
              {t("theme.save")}
            </Button>
          </Actions>
        </>
      }
    >
      <form
        id={formId}
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate(themeName, { onSuccess: onClose });
        }}
      >
        <Columns count={2}>
          <div className="flex flex-col gap-4">
            <InputField
              label={t("theme.name")}
              value={themeName}
              onChange={(event) => setThemeName(event.target.value)}
              error={hasBlankName ? t("fields.onlySpaces") : undefined}
              maxLength={100}
              required
            />
            <SelectField
              label={t("theme.scheme")}
              value={look.scheme}
              onChange={(event) => update({ scheme: event.target.value as Look["scheme"] })}
            >
              <option value="light">{t("theme.schemes.light")}</option>
              <option value="dark">{t("theme.schemes.dark")}</option>
            </SelectField>
            <div className="flex flex-wrap gap-6">
              <ColorField
                label={t("theme.primaryColor")}
                value={look.primaryColor}
                onChange={(primaryColor) => update({ primaryColor })}
              />
              <ColorField
                label={t("theme.accentColor")}
                value={look.accentColor}
                onChange={(accentColor) => update({ accentColor })}
              />
            </div>
            <SelectField
              label={t("theme.background")}
              value={background.kind}
              onChange={(event) =>
                changeKind(event.target.value as (typeof backgroundKinds)[number])
              }
            >
              {backgroundKinds.map((kind) => (
                <option key={kind} value={kind}>
                  {t(`theme.backgrounds.${kind}`)}
                </option>
              ))}
            </SelectField>
            {background.kind === "image" ? (
              <InputField
                label={t("theme.image")}
                help={t("theme.imageHelp")}
                type="file"
                accept={imageTypes.join()}
                required={background.url === ""}
                onChange={(event) => setFile(event.target.files?.[0])}
              />
            ) : (
              <ColorField
                label={t("theme.backgroundColor")}
                value={background.color}
                onChange={(color) => update({ background: { ...background, color } })}
              />
            )}
            {background.kind !== "color" && (
              <InputField
                label={t("theme.blur", { value: look.blurInPixels })}
                type="range"
                min={0}
                max={40}
                value={look.blurInPixels}
                onChange={(event) => update({ blurInPixels: Number(event.target.value) })}
              />
            )}
            <Disclosure label={t("theme.blockSurface")}>
              <SurfaceFields
                surface={look.blockSurface}
                inherited={[]}
                palette={createPalette(look)}
                onChange={(blockSurface) => update({ blockSurface })}
              />
            </Disclosure>
          </div>
          <div className="order-first sticky top-0 z-10 -mx-6 border-line border-b bg-panel px-6 pb-3 sm:order-last sm:mx-0 sm:self-start sm:border-b-0 sm:bg-transparent sm:p-0">
            <ThemePreview look={look} detailed />
          </div>
        </Columns>
      </form>
    </Dialog>
  );
}

async function toStored(
  background: Look["background"],
  file: File | undefined,
): Promise<ThemeRequest["background"]> {
  if (background.kind !== "image") return background;
  // Without a new file, the address is still the one of the image already stored.
  if (!file) return { kind: "image", imageId: background.url.split("/").at(-1) ?? "" };
  return { kind: "image", imageId: await uploadImage(file) };
}

type ColorFieldProps = { label: string; value: string; onChange: (color: string) => void };

const ColorField = ({ label, value, onChange }: ColorFieldProps) => (
  <InputField
    label={label}
    type="color"
    value={value}
    onChange={(event) => onChange(event.target.value)}
  />
);
