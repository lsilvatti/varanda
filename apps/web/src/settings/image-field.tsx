import { type ReactNode, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Field } from "../field.tsx";
import { imageUrl } from "../theme/current-theme.ts";

/** The stored image, if any, and the file chosen to replace it. */
export type PickedImage = { id: string | null; file?: File };

type Props = {
  id: string;
  label: string;
  help: string;
  image: PickedImage;
  /** Shown while there is no image. */
  fallback: ReactNode;
  onChange: (image: PickedImage) => void;
};

export function ImageField({ id, label, help, image, fallback, onChange }: Props) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [fileUrl, setFileUrl] = useState<string>();
  const { file } = image;

  useEffect(() => {
    // Otherwise the browser keeps showing the name of a file that is no longer chosen.
    if (!file && input.current) input.current.value = "";
    if (!file) return setFileUrl(undefined);
    const url = URL.createObjectURL(file);
    setFileUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const url = fileUrl ?? (image.id && imageUrl(image.id));
  return (
    <Field id={id} label={label} help={help}>
      <div className="flex flex-wrap items-center gap-3">
        {url ? <img src={url} alt="" className="size-12 flex-none object-contain" /> : fallback}
        <input
          ref={input}
          id={id}
          type="file"
          accept="image/png,image/svg+xml"
          aria-describedby={`${id}-help`}
          className="min-w-0 flex-1"
          onChange={(event) => {
            const chosen = event.target.files?.[0];
            onChange(chosen ? { id: image.id, file: chosen } : { id: image.id });
          }}
        />
        {url && (
          <button
            type="button"
            className="border border-control"
            aria-label={t("identity.removeImage", { image: label })}
            onClick={() => onChange({ id: null })}
          >
            {t("identity.remove")}
          </button>
        )}
      </div>
    </Field>
  );
}
