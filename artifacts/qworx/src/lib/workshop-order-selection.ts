export function toggleMultiChoice<T extends string>(
  selected: T[],
  choice: T,
): T[] {
  return selected.includes(choice)
    ? selected.filter((item) => item !== choice)
    : [...selected, choice];
}

export function resolveSelectedLabels(
  selected: string[],
  otherLabel: string,
  customValue: string,
): string[] {
  const custom = customValue.trim();
  return [...new Set(
    selected.flatMap((choice) =>
      choice === otherLabel ? (custom ? [custom] : []) : [choice],
    ),
  )];
}

export function suggestedPieceShape(selectedShapes: string[]): "L" | "U" | "normal" {
  if (selectedShapes.includes("L")) return "L";
  if (selectedShapes.includes("U")) return "U";
  return "normal";
}

export function normalizeLegacyOrderChoices(
  choices: unknown,
  legacyChoice: unknown,
): string[] {
  if (Array.isArray(choices)) {
    const normalized = [...new Set(
      choices
        .filter((choice): choice is string => typeof choice === "string")
        .map((choice) => choice.trim())
        .filter(Boolean),
    )];
    if (normalized.length) return normalized;
  }
  return typeof legacyChoice === "string" && legacyChoice.trim()
    ? [legacyChoice.trim()]
    : [];
}

export function hasOrderSpecialty(specialties: string[]): boolean {
  return specialties.some((specialty) => specialty.trim().length > 0);
}
