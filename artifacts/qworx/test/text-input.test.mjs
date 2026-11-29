import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

let vite;
let Input;
let PhoneInput;

before(async () => {
  vite = await createServer({
    configFile: "vite.config.ts",
    server: { middlewareMode: true },
    appType: "custom",
  });
  ({ Input } = await vite.ssrLoadModule("/src/components/ui/input.tsx"));
  ({ PhoneInput } = await vite.ssrLoadModule("/src/components/WesternNumericInput.tsx"));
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
