import type { Language } from "@varanda/contract";
import i18next from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./locales/en.json" with { type: "json" };
import pt from "./locales/pt.json" with { type: "json" };

const resources: Record<Language, { translation: typeof en }> = {
  en: { translation: en },
  pt: { translation: pt },
};

i18next.on("languageChanged", (language) => {
  document.documentElement.lang = language;
});

await i18next.use(initReactI18next).init({
  resources,
  lng: navigator.language,
  supportedLngs: Object.keys(resources),
  nonExplicitSupportedLngs: true,
  fallbackLng: "en",
  interpolation: { escapeValue: false },
});

/** Null follows the browser. */
export function applyLanguage(language: Language | null) {
  const wanted = language ? inRegion(language) : navigator.language;
  if (i18next.language !== wanted) void i18next.changeLanguage(wanted);
}

/** Keeps the browser's region for dates and times when it speaks the chosen language. */
const inRegion = (language: Language) =>
  navigator.languages.find((known) => known.split("-")[0] === language) ?? language;
