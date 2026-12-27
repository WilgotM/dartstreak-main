// @vitest-environment jsdom
import { expect, it } from "vitest";
import i18n, { ready } from "./index";

it("loads Swedish by region and falls back to English for a retired language", async () => {
  await ready;
  await i18n.changeLanguage("sv-SE");
  expect(i18n.t("common.close")).toBe("Stäng");
  expect(document.documentElement.lang).toBe("sv");
  await i18n.changeLanguage("de");
  expect(i18n.t("common.close")).toBe("Close");
  expect(document.documentElement.lang).toBe("en");
});
