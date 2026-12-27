import { useTranslation } from "react-i18next";

export default function DartbotScores({
  darts,
}: {
  darts: { score: number; label: string }[];
}) {
  const { t } = useTranslation();
  return (
    <ol className="dartbot-scores">
      {[0, 1, 2].map((index) => {
        const dart = darts[index];
        const label =
          dart?.score === 0 || dart?.label === "MISS"
            ? t("trainingDartbot.miss")
            : dart?.label === "BULL"
              ? t("dartControls.bull")
              : dart?.label;
        return (
          <li key={index}>
            <span>{t("trainingDartbot.dart", { index: index + 1 })}</span>
            <strong>{label ?? "–"}</strong>
          </li>
        );
      })}
    </ol>
  );
}
