import { maximumImageBytes } from "@varanda/contract";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Field } from "../components/index.ts";
import { imageUrl } from "../theme/current-theme.ts";

/** The stored image, if any, and the file chosen to replace it. */
export type PickedImage = { id: string | null; file?: File };

type Props = {
  label: string;
  help: string;
  image: PickedImage;
  /** Shown while there is no image. */
  fallback: ReactNode;
  onChange: (image: PickedImage) => void;
};

export function ImageField({ label, help, image, fallback, onChange }: Props) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [fileUrl, setFileUrl] = useState<string>();
  const [error, setError] = useState<string>();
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
    <Field label={label} help={help} error={error}>
      {(control) => (
        <div className="flex flex-wrap items-center gap-3">
          {url ? <img src={url} alt="" className="size-12 flex-none object-contain" /> : fallback}
          <input
            ref={input}
            {...control}
            type="file"
            accept="image/png,image/svg+xml"
            className="varanda-input min-w-0 flex-1"
            onChange={(event) => {
              const chosen = event.target.files?.[0];
              if (chosen && chosen.size > maximumImageBytes) {
                event.target.value = "";
                setError(t("errors.image-not-accepted"));
                return;
              }
              setError(undefined);
              onChange(chosen ? { id: image.id, file: chosen } : { id: image.id });
            }}
          />
          {url && (
            <Button
              aria-label={t("identity.removeImage", { image: label })}
              onClick={() => {
                setError(undefined);
                onChange({ id: null });
              }}
            >
              {t("identity.remove")}
            </Button>
          )}
        </div>
      )}
    </Field>
  );
}
