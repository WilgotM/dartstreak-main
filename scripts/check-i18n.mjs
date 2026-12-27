import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

function messages(lang) {
  const entries = new Map();
  function visit(group, prefix = "") {
    for (const [name, value] of Object.entries(group)) {
      const key = prefix + name;
      if (typeof value === "string" && value.trim()) entries.set(key, value);
      else if (value && typeof value === "object" && !Array.isArray(value))
        visit(value, key + ".");
      else throw new Error(`${lang}.json: empty or invalid text at ${key}`);
    }
  }
  visit(JSON.parse(readFileSync(`src/i18n/locales/${lang}.json`, "utf8")));
  return entries;
}

const en = messages("en");
const sv = messages("sv");
const keys = new Set([...en.keys(), ...sv.keys()]);
const variables = (text) =>
  [...text.matchAll(/{{\s*([^},]+)[^}]*}}/g)]
    .map((m) => m[1].trim())
    .sort()
    .join(",");

for (const file of readdirSync("src", { recursive: true })) {
  if (!/\.[jt]sx?$/.test(file)) continue;
  const source = readFileSync(join("src", file), "utf8");
  for (const [, key] of source.matchAll(
    /\bt\(\s*["'`]([\w.-]+)["'`]\s*(?=[,)])/g,
  ))
    keys.add(key);
}

for (const key of keys) {
  if (!en.has(key) || !sv.has(key)) {
    console.error(
      `${key} missing in ${!en.has(key) ? "en" : ""} ${!sv.has(key) ? "sv" : ""}`,
    );
    process.exitCode = 1;
  } else if (variables(en.get(key)) !== variables(sv.get(key))) {
    console.error(`${key} has different placeholders in en and sv`);
    process.exitCode = 1;
  }
}
if (!process.exitCode) console.log(`EN/SV: ${keys.size} keys verified`);
