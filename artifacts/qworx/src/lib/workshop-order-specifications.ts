export type WorkshopOrderPieceDraft = {
  id: string;
  name: string;
  length: string;
};

export const workshopOrderPiecePresets = [
  "1p",
  "2p",
  "3p",
  "فرماجة",
  "قطعة مخصصة",
] as const;

export function formatWorkshopOrderDimensions(
  pieces: WorkshopOrderPieceDraft[],
): string {
  return pieces
    .map((piece) => {
      const name = piece.name.trim();
      const length = Number(piece.length);
      if (!name || !Number.isFinite(length) || length <= 0) return "";
      return `${name}: ${length} سم`;
    })
    .filter(Boolean)
    .join(" + ");
}
