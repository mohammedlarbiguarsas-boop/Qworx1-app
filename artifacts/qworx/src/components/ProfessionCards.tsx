import { professions, useProfession, type Profession } from "@/lib/profession";
import { useI18n } from "@/lib/i18n";
import { Check } from "lucide-react";

export function ProfessionCards({
  onSelect,
  compact = false,
}: {
  onSelect?: (p: Profession) => void;
  compact?: boolean;
}) {
  const { t } = useI18n();
  const { profession, setProfession } = useProfession();

  return (
    <div className={compact ? "space-y-2" : "space-y-3"}>
      {professions.map((p) => {
        const active = profession === p.id;
        return (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              setProfession(p.id);
              onSelect?.(p.id);
            }}
            className={`flex w-full items-start gap-4 rounded-3xl bg-card text-start transition-all duration-200 active:scale-[0.99] ${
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
