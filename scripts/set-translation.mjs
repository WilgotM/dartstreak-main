import { readFileSync, writeFileSync } from "node:fs";

const [key, en, sv, ...extra] = process.argv.slice(2);
if (!key || !en?.trim() || !sv?.trim() || extra.length) {
  throw new Error('Usage: npm run i18n:set -- key "English" "Svenska"');
}
const parts = key.split(".");
if (parts.some((part) => !/^[\w-]+$/.test(part) || part in Object.prototype)) {
  throw new Error("Invalid translation key");
}
const leaf = parts.pop();
const changes = Object.entries({ en, sv }).map(([lang, text]) => {
  const file = `src/i18n/locales/${lang}.json`;
  const data = JSON.parse(readFileSync(file, "utf8"));
  let group = data;
  for (const part of parts) {
    group = group[part] ??= {};
    if (typeof group !== "object")
      throw new Error(`${part} is already a message`);
  }
  if (typeof group[leaf] === "object") throw new Error(`${key} is a group`);
  group[leaf] = text;
  return [file, JSON.stringify(data, null, 2) + "\n"];
});
for (const [file, content] of changes) writeFileSync(file, content);
