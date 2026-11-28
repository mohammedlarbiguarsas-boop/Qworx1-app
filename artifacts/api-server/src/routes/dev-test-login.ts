import { clerkClient } from "@clerk/express";
import { eq } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { Router, type IRouter, type Request, type Response } from "express";

import { db, qworxProfiles, qworxWorkshops } from "@workspace/db";
import { isDevTestLoginEnabled } from "../lib/devTestLoginGuard";
import {
  devTestProfileForRole,
  devTestRoleDefinitions,
  parseDevTestRole,
  type DevTestRole,
} from "../lib/devTestLoginRoles";

const router: IRouter = Router();

function isSameOriginRequest(req: Request): boolean {
  const origin = req.get("origin");
  const forwardedHost = req.get("x-forwarded-host")?.split(",")[0]?.trim();
  const requestHost = forwardedHost || req.get("host");
  if (!origin || !requestHost) return false;

  try {
    return new URL(origin).host === requestHost;
  } catch {
    return false;
  }
}

async function getOrCreateTestClerkUser(role: DevTestRole) {
  const externalId = `qworx-dev-test-${role}`;
  const existingUsers = await clerkClient.users.getUserList({
    externalId: [externalId],
    limit: 1,
  });
  const existingUser = existingUsers.data[0];

  if (existingUser) {
    if (existingUser.publicMetadata.qworxDevTestRole !== role) {
      throw new Error("Development test user role marker did not match.");
    }
    return existingUser;
  }

  const roleInfo = devTestRoleDefinitions[role];
  return clerkClient.users.createUser({
    externalId,
    emailAddress: [roleInfo.email],
    emailAddressIdentificationStatus: ["reserved"],
    firstName: roleInfo.name,
    publicMetadata: { qworxDevTestRole: role },
    skipPasswordRequirement: true,
  });
}

async function ensureQworxProfile(userId: string, role: DevTestRole) {
  const profileSeed = devTestProfileForRole(role);

  await db.insert(qworxProfiles).values({
    id: userId,
    ...profileSeed,
  }).onConflictDoNothing();

  const [storedProfile] = await db
    .select({ role: qworxProfiles.role, name: qworxProfiles.name })
    .from(qworxProfiles)
    .where(eq(qworxProfiles.id, userId));
  if (!storedProfile || storedProfile.role !== role) {
    throw new Error("Development test profile does not match its Clerk identity.");
  }

  if (role === "workshopOwner") {
    await db
      .insert(qworxWorkshops)
      .values({
        ownerId: userId,
        name: storedProfile.name,
        publicCode: `WRK-${randomBytes(5).toString("hex").toUpperCase()}`,
      })
      .onConflictDoNothing();
  }
}

router.get("/qworx/dev-test-login/status", (_req, res): void => {
  res.set("Cache-Control", "no-store");
  res.json({ enabled: isDevTestLoginEnabled() });
});

router.post("/qworx/dev-test-login", async (req: Request, res: Response): Promise<void> => {
  if (!isDevTestLoginEnabled()) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  if (!isSameOriginRequest(req)) {
    res.status(403).json({ error: "Same-origin request required" });
    return;
  }

  const role = parseDevTestRole(req.body);
  if (!role) {
    res.status(400).json({ error: "Choose a supported development test role." });
    return;
  }

  try {
    const user = await getOrCreateTestClerkUser(role);
    await ensureQworxProfile(user.id, role);
    const signInToken = await clerkClient.signInTokens.createSignInToken({
      userId: user.id,
      expiresInSeconds: 300,
    });

    res.set("Cache-Control", "no-store");
    res.json({ ticket: signInToken.token, role });
  } catch (error) {
    req.log.error({ err: error, role }, "Could not issue a Qworx development test login.");
    res.status(503).json({ error: "Could not prepare this development test account." });
  }
});

export default router;
