import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const localeFiles = new URL("../src/locales/", import.meta.url);
const i18nSource = new URL("../src/lib/i18n.tsx", import.meta.url);
const rootSource = new URL("../src/routes/__root.tsx", import.meta.url);
const locales = Object.fromEntries(
  await Promise.all(
    ["ar", "fr", "en"].map(async (locale) => [
      locale,
      JSON.parse(await readFile(new URL(`${locale}.json`, localeFiles), "utf8")),
    ]),
  ),
);

test("all supported locales define the same complete translation key set", () => {
  const keys = Object.keys(locales.ar).sort();
  for (const locale of ["fr", "en"]) {
    assert.deepEqual(Object.keys(locales[locale]).sort(), keys);
  }
});

test("search, navigation, and recovery labels exist in each locale", () => {
  const keys = [
    "search.title",
    "search.recent",
    "search.suggested",
    "search.follow",
    "search.role.sewing",
    "nav.reels",
    "nav.trips",
    "nav.tripLedger",
    "app.notFound.title",
    "app.error.retry",
  ];
  for (const locale of ["ar", "fr", "en"]) {
    for (const key of keys) {
      assert.ok(locales[locale][key]?.trim(), `${locale}.${key} is missing`);
    }
  }
});

test("Arabic search labels are not French fallbacks", () => {
  for (const key of ["search.title", "search.recent", "search.suggested", "search.follow"]) {
    assert.doesNotMatch(locales.ar[key], /Recherche|Recherches|découvrir|Suivi/);
  }
});

test("i18n falls back safely outside the provider and the root shares one context module", async () => {
  const [i18n, root] = await Promise.all([
    readFile(i18nSource, "utf8"),
    readFile(rootSource, "utf8"),
  ]);
  assert.match(i18n, /createContext<I18nValue>\(fallbackI18nValue\)/);
  assert.match(i18n, /export function useI18n\(\)\s*\{\s*return useContext\(I18nContext\);\s*\}/);
  assert.doesNotMatch(i18n, /useI18n must be used within I18nProvider/);
  assert.match(root, /import \{ I18nProvider, useI18n \} from "@\/lib\/i18n";/);
});
