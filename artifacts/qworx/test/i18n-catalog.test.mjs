import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const localeFiles = new URL("../src/locales/", import.meta.url);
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
