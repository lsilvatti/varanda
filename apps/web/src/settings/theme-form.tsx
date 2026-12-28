import { type Appearance, imageTypes, type ThemeRequest } from "@varanda/contract";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { uploadImage } from "../api.ts";
import { ErrorMessage } from "../error-message.tsx";
import { Field } from "../field.tsx";
import type { ResolvedTheme } from "../theme/current-theme.ts";
import { createPalette, type Look } from "../theme/palette.ts";
import { useAppearanceChange } from "../theme/use-appearance.ts";
import { ThemePreview } from "./theme-preview.tsx";

type Props = {
  title: string;
  name?: string;
  startingPoint: ResolvedTheme;
  request: (values: ThemeRequest) => Promise<Appearance>;
  onClose: () => void;
};

const backgroundKinds = ["cobogo", "color", "image"] as const;

export function ThemeForm({ title, name = "", startingPoint, request, onClose }: Props) {
  const { t } = useTranslation();
  const [look, setLook] = useState(startingPoint.look);
  const [file, setFile] = useState<File>();
  const { background } = look;
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => dialog.current?.showModal(), []);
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
    const { look } = startingPoint;
    if (kind === look.background.kind) return update({ background: look.background });
    if (kind === "image") return update({ background: { kind, url: "" } });
    // Kept while switching between the wall and a plain color.
    const color = background.kind === "image" ? createPalette(look).background : background.color;
    update({ background: { kind, color } });
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      className="varanda-dialog m-auto w-full max-w-4xl rounded-3xl border-0 bg-panel p-6 text-ink"
    >
      <form
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          const themeName = String(new FormData(event.currentTarget).get("themeName"));
          save.mutate(themeName, { onSuccess: onClose });
        }}
      >
        <h4 id={titleId} className="font-semibold text-xl">
          {title}
        </h4>
        <div className="grid gap-5 md:grid-cols-2">
          <div className="flex flex-col gap-4">
            <Field id="theme-name" label={t("theme.name")}>
              <input
                id="theme-name"
                name="themeName"
                defaultValue={name}
                maxLength={100}
                required
              />
            </Field>
            <Field id="theme-scheme" label={t("theme.scheme")}>
              <select
                id="theme-scheme"
                value={look.scheme}
                onChange={(event) => update({ scheme: event.target.value as Look["scheme"] })}
              >
                <option value="light">{t("theme.schemes.light")}</option>
                <option value="dark">{t("theme.schemes.dark")}</option>
              </select>
            </Field>
            <div className="flex flex-wrap gap-6">
              <ColorField
                id="theme-primary"
                label={t("theme.primaryColor")}
                value={look.primaryColor}
                onChange={(primaryColor) => update({ primaryColor })}
              />
              <ColorField
                id="theme-accent"
                label={t("theme.accentColor")}
                value={look.accentColor}
                onChange={(accentColor) => update({ accentColor })}
              />
            </div>
            <Field id="theme-background" label={t("theme.background")}>
              <select
                id="theme-background"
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
              </select>
            </Field>
            {background.kind === "image" ? (
              <Field id="theme-image" label={t("theme.image")} help={t("theme.imageHelp")}>
                <input
                  id="theme-image"
                  type="file"
                  accept={imageTypes.join()}
                  aria-describedby="theme-image-help"
                  required={background.url === ""}
                  onChange={(event) => setFile(event.target.files?.[0])}
                />
              </Field>
            ) : (
              <ColorField
                id="theme-background-color"
                label={t("theme.backgroundColor")}
                value={background.color}
                onChange={(color) => update({ background: { ...background, color } })}
              />
            )}
            {background.kind !== "color" && (
              <Field id="theme-blur" label={t("theme.blur")}>
                <input
                  id="theme-blur"
                  type="range"
                  min={0}
                  max={40}
                  value={look.blurInPixels}
                  onChange={(event) => update({ blurInPixels: Number(event.target.value) })}
                />
              </Field>
            )}
          </div>
          <ThemePreview look={look} />
        </div>
        <ErrorMessage error={save.error} />
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="border border-control" onClick={onClose}>
            {t("actions.cancel")}
          </button>
          <button type="submit" disabled={save.isPending}>
            {t("theme.save")}
          </button>
        </div>
      </form>
    </dialog>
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

type ColorFieldProps = {
  id: string;
  label: string;
  value: string;
  onChange: (color: string) => void;
};

function ColorField({ id, label, value, onChange }: ColorFieldProps) {
  return (
    <Field id={id} label={label}>
      <input
        id={id}
        type="color"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  );
}
