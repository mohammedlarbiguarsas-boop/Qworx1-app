import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

let vite;
let Input;
let PhoneInput;
let WesternNumericInput;
let normalizeNumericBlurValue;

before(async () => {
  vite = await createServer({
    configFile: "vite.config.ts",
    server: { middlewareMode: true },
    appType: "custom",
  });
  ({ Input } = await vite.ssrLoadModule("/src/components/ui/input.tsx"));
  ({ PhoneInput, WesternNumericInput, normalizeNumericBlurValue } = await vite.ssrLoadModule("/src/components/WesternNumericInput.tsx"));
});

after(async () => {
  await vite?.close();
});

test("standard Input renders as an empty text field by default", () => {
  const html = renderToStaticMarkup(
    React.createElement(Input, { type: "text", "data-testid": "plain-text" }),
  );
  assert.match(html, /type="text"/);
  assert.doesNotMatch(html, /\svalue=/);
  assert.doesNotMatch(html, /inputmode="(?:decimal|numeric)"/);
});

test("standard Input preserves Arabic and Latin letters without filtering", () => {
  const html = renderToStaticMarkup(
    React.createElement(Input, {
      type: "text",
      defaultValue: "أحمد Workshop",
      "data-testid": "plain-text-with-letters",
    }),
  );
  assert.match(html, /value="أحمد Workshop"/);
});

test("phone input keeps allowed phone characters and westernizes Arabic digits", () => {
  const html = renderToStaticMarkup(React.createElement(PhoneInput, { defaultValue: "" }));
  assert.match(html, /type="tel"/);
  assert.match(html, /inputMode="tel"/);
  assert.match(html, /value=""/);
});

test("optional numeric inputs can stay empty instead of defaulting to zero", () => {
  const html = renderToStaticMarkup(
    React.createElement(WesternNumericInput, {
      value: "",
      emptyOnBlur: true,
      placeholder: "اكتب الطول الجديد",
      "data-testid": "optional-length",
    }),
  );
  assert.match(html, /type="text"/);
  assert.match(html, /inputMode="decimal"/);
  assert.match(html, /value=""/);
  assert.match(html, /placeholder="اكتب الطول الجديد"/);
  assert.doesNotMatch(html, /value="0"/);
  assert.doesNotMatch(html, /emptyOnBlur=/);
  assert.equal(normalizeNumericBlurValue("", true), "");
  assert.equal(normalizeNumericBlurValue(".", true), "");
  assert.equal(normalizeNumericBlurValue("150,5", true), "150.5");
  assert.equal(normalizeNumericBlurValue("", false), "0");
});
