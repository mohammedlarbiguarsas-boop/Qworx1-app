import { Plus, Trash2 } from "lucide-react";

import { WesternNumericInput } from "@/components/WesternNumericInput";

export type WorkshopOrderMaterialDraft = {
  id: string;
  inventoryItemId: string;
  itemName: string;
  category: string;
  unit: string;
  quantity: string;
};

type InventoryOption = {
  id: string;
  name: string;
  category: string;
  unit: string;
};

const units = [
  ["piece", "قطعة"],
  ["meter", "متر"],
  ["kg", "كغ"],
  ["board", "لوح"],
  ["box", "علبة"],
  ["roll", "رول"],
  ["liter", "لتر"],
  ["bag", "كيس"],
] as const;

const newId = () => `order-material-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export function WorkshopOrderMaterialsEditor({
  materials,
  inventory,
  onChange,
}: {
  materials: WorkshopOrderMaterialDraft[];
  inventory: InventoryOption[];
  onChange: (materials: WorkshopOrderMaterialDraft[]) => void;
}) {
  const update = (id: string, patch: Partial<WorkshopOrderMaterialDraft>) =>
    onChange(materials.map((material) => material.id === id ? { ...material, ...patch } : material));

  const linkInventoryItem = (id: string, inventoryItemId: string) => {
    const match = inventory.find((item) => item.id === inventoryItemId);
    update(id, match
      ? {
          inventoryItemId: match.id,
          itemName: match.name,
          category: match.category,
          unit: match.unit,
        }
      : { inventoryItemId: "", category: "مواد أخرى" });
  };

  return (
    <div className="mt-4 rounded-xl border border-border p-3" data-testid="workshop-order-materials-editor">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-bold">المواد المطلوبة</h4>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            إجمالي الطلبية كاملة. اربط المادة بالمخزون أو أدخلها يدوياً.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onChange([
            ...materials,
            {
              id: newId(),
              inventoryItemId: "",
              itemName: "",
              category: "مواد أخرى",
              unit: "piece",
              quantity: "1",
            },
          ])}
          className="inline-flex min-h-12 items-center gap-1 rounded-lg border border-border px-3 text-xs font-bold"
          data-testid="button-add-order-material"
        >
          <Plus className="size-4" /> إضافة مادة
        </button>
      </div>

      {!materials.length ? (
        <p className="mt-3 text-xs text-muted-foreground">أضف مواد المخزون أو المواد التي ستوفرها لاحقاً.</p>
      ) : (
        <div className="mt-3 space-y-3">
          {materials.map((material, index) => {
            const exactMatch = inventory.find(
              (item) => item.name.trim().toLocaleLowerCase() === material.itemName.trim().toLocaleLowerCase(),
            );
            return (
              <article key={material.id} className="rounded-xl border border-border bg-background p-3" data-testid={`row-order-material-${index}`}>
                <div className="grid gap-2 sm:grid-cols-[1.2fr_0.8fr_auto] sm:items-end">
                  <label className="text-xs font-semibold text-muted-foreground">
                    اسم المادة
                    <input
                      value={material.itemName}
                      onChange={(event) => {
                        const itemName = event.target.value;
                        const match = inventory.find(
                          (item) => item.name.trim().toLocaleLowerCase() === itemName.trim().toLocaleLowerCase(),
                        );
                        update(material.id, match
                          ? {
                              itemName: match.name,
                              inventoryItemId: match.id,
                              category: match.category,
                              unit: match.unit,
                            }
                          : {
                              itemName,
                              inventoryItemId: "",
                              category: "مواد أخرى",
                            });
                      }}
                      list="workshop-order-inventory-names"
                      maxLength={100}
                      placeholder="مثال: خشب أو قماش"
                      className="mt-1 h-12 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground"
                      data-testid={`input-order-material-name-${index}`}
                    />
                  </label>
                  <label className="text-xs font-semibold text-muted-foreground">
                    الكمية
                    <WesternNumericInput
                      value={material.quantity}
                      onChange={(event) => update(material.id, { quantity: event.currentTarget.value })}
                      min="0"
                      step="any"
                      className="mt-1 h-12 w-full rounded-lg border border-border bg-card px-3 text-sm tabular-nums text-foreground"
                      data-testid={`input-material-quantity-${index}`}
                    />
                  </label>
                  <button
                    type="button"
                    aria-label="حذف المادة"
                    onClick={() => onChange(materials.filter((entry) => entry.id !== material.id))}
                    className="flex size-12 items-center justify-center rounded-lg border border-border text-muted-foreground"
                    data-testid={`button-remove-material-${index}`}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <label className="text-xs font-semibold text-muted-foreground">
                    الوحدة
                    <select
                      value={material.unit}
                      onChange={(event) => update(material.id, { unit: event.target.value })}
                      className="mt-1 h-12 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground"
                      data-testid={`select-order-material-unit-${index}`}
                    >
                      {units.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </label>
                  <label className="text-xs font-semibold text-muted-foreground">
                    ربط المادة بالمخزون
                    <select
                      value={material.inventoryItemId}
                      onChange={(event) => linkInventoryItem(material.id, event.target.value)}
                      className="mt-1 h-12 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground"
                      data-testid={`select-order-material-inventory-${index}`}
                    >
                      <option value="">إدخال حر، دون خصم من المخزون</option>
                      {inventory.map((item) => (
                        <option key={item.id} value={item.id}>{item.name} · {item.unit}</option>
                      ))}
                    </select>
                  </label>
                </div>
                {material.inventoryItemId && exactMatch ? (
                  <p className="mt-2 text-[11px] text-emerald-800">مرتبطة بالمخزون: {exactMatch.name}</p>
                ) : (
                  <p className="mt-2 text-[11px] text-muted-foreground">مادة حرة؛ لن تُخصم من رصيد المخزون.</p>
                )}
              </article>
            );
          })}
        </div>
      )}
      <datalist id="workshop-order-inventory-names">
        {inventory.map((item) => <option key={item.id} value={item.name} />)}
      </datalist>
    </div>
  );
}
