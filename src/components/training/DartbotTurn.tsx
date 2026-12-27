import { Bot } from "lucide-react";
import { useTranslation } from "react-i18next";
import DartbotScores from "@/components/training/DartbotScores";
import type { DartbotLevel } from "@/lib/trainingDartbot";
import "@/components/training/dartbot.css";

interface DartbotTurnProps {
  level: DartbotLevel;
  darts?: { label: string; score: number }[];
  status?: string;
}

export default function DartbotTurn({
  level,
  darts,
  status,
}: DartbotTurnProps) {
  const { t } = useTranslation();
  return (
    <section className="dartbot-turn" aria-live="polite">
      <div className="dartbot-heading">
        <strong>
          <Bot aria-hidden="true" />
          {t("trainingDartbot.name")}
        </strong>
        <span>
          {t("trainingDartbot.levelAverage", {
            level: level.id,
            average: level.average,
          })}
        </span>
      </div>
      <p>{status ?? t("trainingDartbot.throwing")}</p>
      {darts && <DartbotScores darts={darts} />}
    </section>
  );
}
