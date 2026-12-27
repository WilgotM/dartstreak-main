export const DEFAULT_LANGUAGE = "en";
export const LANGUAGE_STORAGE_KEY = "dartstreak-language";
export const APP_LANGUAGES = [
  { code: "en", nativeName: "English", locale: "en-US" },
  { code: "sv", nativeName: "Svenska", locale: "sv-SE" },
] as const;

type Language = string | null | undefined;

export function resolveAppLanguage(language: Language) {
  const code = language?.toLowerCase().split("-")[0];
  return APP_LANGUAGES.find((item) => item.code === code) ?? APP_LANGUAGES[0];
}

export const normalizeLanguageCode = (language: Language) =>
  resolveAppLanguage(language).code;
export const getIntlLocale = (language: Language) =>
  resolveAppLanguage(language).locale;
