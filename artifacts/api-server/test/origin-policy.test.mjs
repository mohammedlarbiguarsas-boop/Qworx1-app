import assert from "node:assert/strict";
import test from "node:test";

import { isRequestOriginAllowed } from "../src/lib/originPolicy.ts";

const allowedOrigins = new Set([
  "https://qworx.example",
  "capacitor://localhost",
]);

test("origin policy allows absent origins for same-origin and health requests", () => {
  assert.equal(isRequestOriginAllowed(undefined, allowedOrigins, false), true);
});

test("origin policy allows configured origins and rejects other supplied origins", () => {
  assert.equal(
    isRequestOriginAllowed("https://qworx.example", allowedOrigins, false),
    true,
  );
  assert.equal(
    isRequestOriginAllowed("https://attacker.example", allowedOrigins, false),
    false,
  );
  assert.equal(isRequestOriginAllowed("", allowedOrigins, false), false);
});

test("origin policy retains the explicit development bypass", () => {
  assert.equal(
    isRequestOriginAllowed("https://attacker.example", allowedOrigins, true),
    true,
  );
});
