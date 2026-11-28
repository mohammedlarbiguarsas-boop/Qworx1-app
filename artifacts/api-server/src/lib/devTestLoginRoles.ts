export const devTestRoleDefinitions = {
  workshopOwner: {
    email: "qworx-dev-workshop-owner@example.com",
    name: "صاحب ورشة للاختبار",
    specialties: [],
    profileDetails: {},
  },
  supplier: {
    email: "qworx-dev-supplier@example.com",
    name: "مورد للاختبار",
    specialties: [],
    profileDetails: {},
  },
  transporter: {
    email: "qworx-dev-transporter@example.com",
    name: "ناقل للاختبار",
    specialties: [],
    profileDetails: {
      vehicleType: "شاحنة اختبار",
      availability: "available",
      loadCapacity: "متوسطة",
    },
  },
  worker: {
    email: "qworx-dev-worker@example.com",
    name: "حرفي للاختبار",
    specialties: ["نجارة", "تنجيد"],
    profileDetails: {},
  },
} as const;

export type DevTestRole = keyof typeof devTestRoleDefinitions;

export function isDevTestRole(value: unknown): value is DevTestRole {
  return (
    typeof value === "string" &&
    Object.hasOwn(devTestRoleDefinitions, value)
  );
}

export function parseDevTestRole(body: unknown): DevTestRole | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const role = (body as Record<string, unknown>).role;
  return isDevTestRole(role) ? role : null;
}

export function devTestProfileForRole(role: DevTestRole) {
  const definition = devTestRoleDefinitions[role];
  return {
    role,
    name: definition.name,
    specialties: [...definition.specialties],
    profileDetails: { ...definition.profileDetails },
  };
}
