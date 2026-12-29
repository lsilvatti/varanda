import { maximumImageBytes } from "@varanda/contract";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, FileField } from "../components/index.ts";
import { imageUrl } from "../theme/current-theme.ts";

/** The stored image, if any, and the file chosen to replace it. */
export type PickedImage = { id: string | null; file?: File };

/** Address for showing a stored or newly picked image. */
export function useImageUrl({ id, file }: PickedImage) {
  const [fileUrl, setFileUrl] = useState<string>();

  useEffect(() => {
    if (!file) return setFileUrl(undefined);
    const url = URL.createObjectURL(file);
    setFileUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return fileUrl ?? (id ? imageUrl(id) : undefined);
}

type Props = {
  label: string;
  help: string;
  optional?: boolean;
  image: PickedImage;
  /** Shown while there is no image. */
  fallback: ReactNode;
  onChange: (image: PickedImage) => void;
};

export function ImageField({ label, help, optional, image, fallback, onChange }: Props) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string>();
  const { file } = image;
  const url = useImageUrl(image);

  useEffect(() => {
    // Otherwise picking the same file again after removing or discarding would not trigger change.
    if (!file && input.current) input.current.value = "";
  }, [file]);

  return (
    <FileField
      ref={input}
      label={optional ? t("fields.optional", { label }) : label}
      help={help}
      error={error}
      buttonLabel={url ? t("fields.replaceImage") : t("fields.chooseImage")}
      fileName={file?.name}
      accept="image/png,image/svg+xml"
      preview={
        url ? <img src={url} alt="" className="size-12 flex-none object-contain" /> : fallback
      }
      actions={
        url && (
          <Button
            aria-label={t("identity.removeImage", { image: label })}
            onClick={() => {
              setError(undefined);
              onChange({ id: null });
            }}
          >
            {t("identity.remove")}
          </Button>
        )
      }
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
  );
}
