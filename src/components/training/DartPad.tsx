import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { makePadDart, type PadDart } from "@/lib/padDart";

const NUMBERS = Array.from({ length: 20 }, (_, i) => i + 1);
type Multiplier = 1 | 2 | 3;

export default function DartPad({
  disabled,
  onDarts,
}: {
  disabled: boolean;
  onDarts: (darts: PadDart[]) => void;
}) {
  const { t } = useTranslation();
  const [multiplier, setMultiplier] = useState<Multiplier>(1);
  return (
    <div className="dart-pad">
      <ToggleGroup
        type="single"
        className="dart-pad-segment"
        aria-label={t("dartControls.multiplier")}
        disabled={disabled}
        value={String(multiplier)}
        onValueChange={(value) => {
          if (value) setMultiplier(Number(value) as Multiplier);
        }}
      >
        <ToggleGroupItem value="1">{t("dartControls.single")}</ToggleGroupItem>
        <ToggleGroupItem value="2">{t("dartControls.double")}</ToggleGroupItem>
        <ToggleGroupItem value="3">{t("dartControls.triple")}</ToggleGroupItem>
      </ToggleGroup>
      <div className="dart-pad-number-pad">
        {NUMBERS.map((value) => (
          <button
            key={value}
            type="button"
            disabled={disabled}
            onClick={() => onDarts([makePadDart(value, multiplier)])}
          >
            {value}
          </button>
        ))}
      </div>
      <div className="dart-pad-specials">
        {[0, 25, 50].map((value) => (
          <button
            key={value}
            type="button"
            disabled={disabled}
            onClick={() => onDarts([makePadDart(value)])}
          >
            {value === 0
              ? t("trainingDartbot.miss")
              : value === 50
                ? t("dartControls.bull")
                : "25"}
          </button>
        ))}
      </div>
    </div>
  );
}
