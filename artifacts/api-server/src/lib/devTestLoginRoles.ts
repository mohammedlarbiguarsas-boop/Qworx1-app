export const devTestRoleDefinitions = {
  workshopOwner: {
    email: "qworx-dev-workshop-owner@example.com",
    name: "صاحب ورشة للاختبار",
    specialties: [],
    profileDetails: { onboardingStage: "complete" },
  },
  sewing: {
    email: "qworx-dev-sewing@example.com",
    name: "صاحب ورشة خياطة للاختبار",
    specialties: [],
    profileDetails: { onboardingStage: "complete" },
  },
  showroom: {
    email: "qworx-dev-showroom@example.com",
    name: "معرض بيع للاختبار",
    specialties: [],
    profileDetails: { onboardingStage: "complete" },
  },
  customer: {
    email: "qworx-dev-customer@example.com",
    name: "زبون للاختبار",
    specialties: [],
    profileDetails: { onboardingStage: "complete" },
  },
  supplier: {
    email: "qworx-dev-supplier@example.com",
    name: "مورد للاختبار",
    specialties: [],
    profileDetails: { onboardingStage: "complete" },
  },
  transporter: {
    email: "qworx-dev-transporter@example.com",
    name: "ناقل للاختبار",
    specialties: [],
    profileDetails: {
      onboardingStage: "complete",
      vehicleType: "شاحنة اختبار",
      availability: "available",
      loadCapacity: "متوسطة",
    },
  },
  worker: {
    email: "qworx-dev-worker@example.com",
    name: "حرفي للاختبار",
    specialties: ["نجارة", "تنجيد"],
    profileDetails: { onboardingStage: "complete" },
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
