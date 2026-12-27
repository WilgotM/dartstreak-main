import { useTranslation } from "react-i18next";
import { Bot, Users } from "lucide-react";
import DartbotLevelSelect from "@/components/training/DartbotLevelSelect";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import "@/components/training/dartbot.css";

interface DartbotSetupProps {
  enabled: boolean;
  levelId: number;
  onEnabledChange: (enabled: boolean) => void;
  onLevelChange: (levelId: number) => void;
}

export default function DartbotSetup({
  enabled,
  levelId,
  onEnabledChange,
  onLevelChange,
}: DartbotSetupProps) {
  const { t } = useTranslation();
  return (
    <fieldset className="dartbot-setup">
      <legend>{t("trainingDartbot.opponent")}</legend>
      <ToggleGroup
        type="single"
        value={enabled ? "bot" : "local"}
        aria-label={t("trainingDartbot.opponent")}
        onValueChange={(value) => {
          if (value) onEnabledChange(value === "bot");
        }}
      >
        <ToggleGroupItem value="local">
          <Users aria-hidden="true" />
          {t("trainingDartbot.localPlayers")}
        </ToggleGroupItem>
        <ToggleGroupItem value="bot">
          <Bot aria-hidden="true" />
          {t("trainingDartbot.playBot")}
        </ToggleGroupItem>
      </ToggleGroup>
      {enabled && (
        <DartbotLevelSelect levelId={levelId} onLevelChange={onLevelChange} />
      )}
    </fieldset>
  );
}
