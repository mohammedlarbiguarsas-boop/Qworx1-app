import assert from "node:assert/strict";
import test from "node:test";
import express from "express";

import {
  getDevTestLoginStatus,
  requireDevTestLoginEnabled,
} from "../src/lib/devTestLoginGuard.ts";

test("production reports disabled and returns 404 for development login", async () => {
  const previousNodeEnv = process.env.NODE_ENV;
  const previousFlag = process.env.QWORX_DEV_TEST_LOGIN_ENABLED;
  process.env.NODE_ENV = "production";
  process.env.QWORX_DEV_TEST_LOGIN_ENABLED = "true";

  const serverApp = express();
  serverApp.get("/qworx/dev-test-login/status", getDevTestLoginStatus);
  serverApp.post(
    "/qworx/dev-test-login",
    requireDevTestLoginEnabled,
    (_req, res) => res.json({ ok: true }),
  );
  serverApp.post(
    "/qworx/dev-test-login/seed",
    requireDevTestLoginEnabled,
    (_req, res) => res.json({ ok: true }),
  );
  const server = serverApp.listen(0, "127.0.0.1");

  try {
    await new Promise((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });
    const address = server.address();
    assert.ok(address && typeof address === "object");
    const baseUrl = `http://127.0.0.1:${address.port}`;

    const status = await fetch(`${baseUrl}/qworx/dev-test-login/status`);
    assert.equal(status.status, 200);
    assert.deepEqual(await status.json(), { enabled: false });

    const login = await fetch(`${baseUrl}/qworx/dev-test-login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: "workshopOwner" }),
    });
    assert.equal(login.status, 404);

    const seed = await fetch(`${baseUrl}/qworx/dev-test-login/seed`, {
      method: "POST",
    });
    assert.equal(seed.status, 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
    if (previousFlag === undefined) delete process.env.QWORX_DEV_TEST_LOGIN_ENABLED;
    else process.env.QWORX_DEV_TEST_LOGIN_ENABLED = previousFlag;
  }
});
