import { maximumCodeLength } from "@varanda/contract";
import { useTranslation } from "react-i18next";

/** What is wrong with all the code of a language together, if it is too long to be saved. */
export function useCodeLimitError(language: string, used: number) {
  const { t, i18n } = useTranslation();
  if (used <= maximumCodeLength) return undefined;
  return t("customCode.overLimit", {
    language,
    limit: maximumCodeLength.toLocaleString(i18n.language),
    excess: (used - maximumCodeLength).toLocaleString(i18n.language),
  });
}

/** Where the error stands on the screen, so that a refused save can lead to it. */
export const codeLimitId = (language: "css" | "javaScript") => `settings-${language}-limit`;
