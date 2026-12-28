import i18next from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./locales/en.json" with { type: "json" };
import pt from "./locales/pt.json" with { type: "json" };

const resources = {
  en: { translation: en },
  pt: { translation: pt satisfies typeof en },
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
