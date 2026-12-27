import i18n, { type BackendModule } from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import {
  APP_LANGUAGES,
  DEFAULT_LANGUAGE,
  LANGUAGE_STORAGE_KEY,
} from "./languages";
import english from "./locales/en.json";

const translations: BackendModule = {
  type: "backend",
  init() {},
  async read(language, _namespace) {
    return language === "sv"
      ? (await import("./locales/sv.json")).default
      : english;
  },
};

i18n.on("languageChanged", () => {
  document.documentElement.lang = i18n.resolvedLanguage ?? DEFAULT_LANGUAGE;
});

export const ready = i18n
  .use(translations)
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: { en: { translation: english } },
    partialBundledLanguages: true,
    fallbackLng: DEFAULT_LANGUAGE,
    supportedLngs: APP_LANGUAGES.map(({ code }) => code),
    load: "languageOnly",
    cleanCode: true,
    detection: {
      order: ["localStorage", "navigator", "htmlTag"],
      lookupLocalStorage: LANGUAGE_STORAGE_KEY,
      caches: ["localStorage"],
    },
    interpolation: { escapeValue: false },
  });

export default i18n;
