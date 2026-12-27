import { useId } from "react";
import { useTranslation } from "react-i18next";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DARTBOT_LEVELS } from "@/lib/trainingDartbot";
import "@/components/training/dartbot.css";

interface DartbotLevelSelectProps {
  levelId: number;
  onLevelChange: (levelId: number) => void;
  showHelp?: boolean;
}

export default function DartbotLevelSelect({
  levelId,
  onLevelChange,
  showHelp = true,
}: DartbotLevelSelectProps) {
  const { t } = useTranslation();
  const id = useId();
  return (
    <div className="dartbot-level">
      <label htmlFor={id}>{t("trainingDartbot.difficulty")}</label>
      <Select
        value={String(levelId)}
        onValueChange={(value) => onLevelChange(Number(value))}
      >
        <SelectTrigger
          id={id}
          aria-describedby={showHelp ? `${id}-hint` : undefined}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="dartbot-menu" collisionPadding={12}>
          {DARTBOT_LEVELS.map((level) => (
            <SelectItem key={level.id} value={String(level.id)}>
              {t("trainingDartbot.levelAverage", {
                level: level.id,
                average: level.average,
              })}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {showHelp && (
        <p id={`${id}-hint`}>{t("trainingDartbot.averageExplanation")}</p>
      )}
    </div>
  );
}
