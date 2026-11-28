import type { Profession } from "@/lib/profession";
import { useI18n, type TranslationKey } from "@/lib/i18n";
import { Check } from "lucide-react";

export function ProfessionCards({
  onSelect,
  selectedProfession,
  compact = false,
  disabled = false,
}: {
  onSelect?: (p: Profession) => void;
  selectedProfession?: Profession | null;
  compact?: boolean;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const choices: Array<{ id: Profession; emoji: string; titleKey: TranslationKey; descKey: TranslationKey }> = [
    { id: "workshopOwner", emoji: "🛋", titleKey: "profession.workshopOwner.title", descKey: "profession.workshopOwner.desc" },
    { id: "sewing", emoji: "🧵", titleKey: "profession.sewing.title", descKey: "profession.sewing.desc" },
    { id: "worker", emoji: "👷", titleKey: "profession.worker.title", descKey: "profession.worker.desc" },
    { id: "showroom", emoji: "🛍", titleKey: "profession.showroom.title", descKey: "profession.showroom.desc" },
    { id: "customer", emoji: "👀", titleKey: "profession.customer.title", descKey: "profession.customer.desc" },
  ];

  return (
    <div className={compact ? "space-y-2" : "space-y-3"}>
      {choices.map((p) => {
        const active = selectedProfession === p.id;
        return (
          <button
            key={p.id}
            type="button"
            disabled={disabled}
            onClick={() => {
              if (disabled) return;
              onSelect?.(p.id);
            }}
            className={`flex w-full items-start gap-4 rounded-3xl bg-card text-start transition-all duration-200 active:scale-[0.99] disabled:cursor-wait disabled:opacity-60 ${
              compact ? "px-4 py-3.5" : "px-5 py-5"
            } ${active ? "ring-2 ring-foreground" : ""}`}
            style={{ boxShadow: "var(--shadow-soft)" }}
          >
            <span className={compact ? "text-xl leading-none" : "text-[26px] leading-none"}>
              {p.emoji}
            </span>
            <span className="min-w-0 flex-1">
              <span
                className={`block font-bold text-foreground ${compact ? "text-[14.5px]" : "text-[16px]"}`}
              >
                {t(p.titleKey)}
              </span>
              <span className="mt-1 block text-[12.5px] leading-relaxed text-muted-foreground">
                {t(p.descKey)}
              </span>
            </span>
            {active ? <Check className="mt-1 size-[18px] shrink-0 text-foreground" /> : null}
          </button>
        );
      })}
    </div>
  );
}
