import { Bot } from "lucide-react";
import { useTranslation } from "react-i18next";
import DartbotBoardScene from "@/components/training/DartbotBoardScene";
import DartbotScores from "@/components/training/DartbotScores";
import { cn } from "@/lib/utils";
import type { DartbotLevel, DartbotThrow } from "@/lib/trainingDartbot";
import "@/components/training/dartbot.css";

const NO_DANGER = new Set<number>();

interface DartbotBoard3DProps {
  darts: DartbotThrow[];
  level: DartbotLevel;
  color: string;
  active: boolean;
  dangerNumbers?: Set<number>;
  framed?: boolean;
  showScores?: boolean;
  className?: string;
}

export default function DartbotBoard3D({
  darts,
  level,
  color,
  active,
  dangerNumbers = NO_DANGER,
  framed = true,
  showScores = true,
  className,
}: DartbotBoard3DProps) {
  const { t } = useTranslation();
  const status = active
    ? t("trainingDartbot.throwing")
    : darts.length
      ? t("trainingDartbot.lastThrow")
      : t("trainingDartbot.ready");
  return (
    <figure
      aria-label={t("trainingDartbot.throwView")}
      className={cn("dartbot-board", className)}
      data-framed={framed}
    >
      <figcaption className="dartbot-heading">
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
      </figcaption>
      <div className="dartbot-stage">
        <DartbotBoardScene
          darts={darts}
          dangerNumbers={dangerNumbers}
          color={color}
        />
      </div>
      <div aria-live="polite">
        <p data-active={active}>{status}</p>
        {showScores && <DartbotScores darts={darts} />}
      </div>
    </figure>
  );
}
