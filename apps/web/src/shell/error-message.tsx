import type { ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { ApiError } from "../api.ts";
import { ErrorText } from "../components/index.ts";

/** By the names they have on the screen. */
export type UnsavedSections = {
  /** Where the failure happened. */
  failed: string[];
  /** The others, which were not saved either. */
  waiting: string[];
};

type Props = Omit<ComponentProps<"p">, "children"> & {
  error: Error | null;
  /** What did work, told before what did not. */
  done?: string | undefined;
  /** For what is saved in several requests, so that it is clear which of them failed. */
  unsaved?: UnsavedSections | undefined;
};

export function ErrorMessage({ error, done, unsaved, ...props }: Props) {
  const { t } = useTranslation();
  if (!error) return null;
  const { failed = [], waiting = [] } = unsaved ?? {};
  const problem =
    error instanceof ApiError && error.code === "integration-in-use" && error.services?.length
      ? t("errors.integration-in-use-named", { services: error.services })
      : t(`errors.${error instanceof ApiError ? error.code : "unreachable"}`);
  const sentences = [
    done,
    failed.length > 0 && t("notSaved.failed", { sections: failed }),
    problem,
    waiting.length > 0 && t("notSaved.waiting", { sections: waiting }),
  ];
  return <ErrorText {...props}>{sentences.filter(Boolean).join(" ")}</ErrorText>;
}
