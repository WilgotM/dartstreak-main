import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { makeX01Dart, type X01Dart } from "@/lib/x01Match";

const NUMBERS = Array.from({ length: 20 }, (_, i) => i + 1);
type Multiplier = 1 | 2 | 3;

export default function DartPad({
  disabled,
  onDarts,
}: {
  disabled: boolean;
  onDarts: (darts: X01Dart[]) => void;
}) {
  const { t } = useTranslation();
  const [multiplier, setMultiplier] = useState<Multiplier>(1);
  return (
    <div className="x01-dart-pad">
      <ToggleGroup
        type="single"
        className="x01-segment"
        aria-label={t("x01.multiplier")}
        disabled={disabled}
        value={String(multiplier)}
        onValueChange={(value) => {
          if (value) setMultiplier(Number(value) as Multiplier);
        }}
      >
        <ToggleGroupItem value="1">{t("x01.single")}</ToggleGroupItem>
        <ToggleGroupItem value="2">{t("x01.double")}</ToggleGroupItem>
        <ToggleGroupItem value="3">{t("x01.triple")}</ToggleGroupItem>
      </ToggleGroup>
      <div className="x01-number-pad">
        {NUMBERS.map((value) => (
          <button
            key={value}
            type="button"
            disabled={disabled}
            onClick={() => onDarts([makeX01Dart(value, multiplier)])}
          >
            {value}
          </button>
        ))}
      </div>
      <div className="x01-specials">
        {[0, 25, 50].map((value) => (
          <button
            key={value}
            type="button"
            disabled={disabled}
            onClick={() => onDarts([makeX01Dart(value)])}
          >
            {value === 0
              ? t("trainingDartbot.miss")
              : value === 50
                ? t("x01.bull")
                : "25"}
          </button>
        ))}
      </div>
    </div>
  );
}
