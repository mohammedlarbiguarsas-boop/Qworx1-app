import assert from "node:assert/strict";
import test from "node:test";

import { isDevTestLoginEnabled, warnIfDevTestLoginMisconfigured } from "../src/lib/devTestLoginGuard.ts";
import {
  devTestProfileForRole,
  devTestRoleDefinitions,
  isDevTestRole,
  parseDevTestRole,
} from "../src/lib/devTestLoginRoles.ts";

test("all development role selections map to isolated Qworx profiles", () => {
  const roles = [
    "workshopOwner",
    "sewing",
    "showroom",
    "customer",
    "supplier",
    "transporter",
    "worker",
  ];
  const emails = roles.map((role) => devTestRoleDefinitions[role].email);

  assert.deepEqual(Object.keys(devTestRoleDefinitions), roles);
  assert.equal(new Set(emails).size, roles.length);

  for (const role of roles) {
    assert.equal(isDevTestRole(role), true);
    const profile = devTestProfileForRole(role);
    assert.equal(profile.role, role);
    assert.equal(typeof profile.name, "string");
    assert.ok(Array.isArray(profile.specialties));
    assert.equal(typeof profile.profileDetails, "object");
  }
});

test("test-login requests choose a role, never a browser-supplied user ID", () => {
  assert.equal(parseDevTestRole({ role: "worker", userId: "another-user" }), "worker");
  assert.equal(parseDevTestRole({ role: "workshopOwner", userId: "another-user" }), "workshopOwner");
  assert.equal(parseDevTestRole({ userId: "another-user" }), null);
  assert.equal(parseDevTestRole({ role: "unknown", userId: "another-user" }), null);
});

test("development role test login needs the explicit flag", () => {
  assert.equal(
    isDevTestLoginEnabled({
      NODE_ENV: "development",
      QWORX_DEV_TEST_LOGIN_ENABLED: "true",
    }),
    true,
  );
  assert.equal(
    isDevTestLoginEnabled({
      NODE_ENV: "development",
      QWORX_DEV_TEST_LOGIN_ENABLED: "false",
    }),
    false,
  );
  assert.equal(
    isDevTestLoginEnabled({
      NODE_ENV: "development",
    }),
    false,
  );
});

test("production stays disabled even when the development flag is set", () => {
  assert.equal(
    isDevTestLoginEnabled({
      NODE_ENV: "production",
      QWORX_DEV_TEST_LOGIN_ENABLED: "true",
    }),
    false,
  );
});

test("production configuration logs that the development flag is ignored", () => {
  const messages = [];
  warnIfDevTestLoginMisconfigured(
    { NODE_ENV: "production", QWORX_DEV_TEST_LOGIN_ENABLED: "true" },
    (message) => messages.push(message),
  );
  assert.equal(messages.length, 1);
  assert.match(messages[0], /ignored in production/);
});
