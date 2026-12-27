import { isTV } from "@/tv";
import { Play } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useBoardState } from "@/features/scoring/useBoard";

export default function PracticeButton({
  prefix,
  onStart,
}: {
  prefix: string;
  onStart: () => void;
}) {
  const { t } = useTranslation();
  const board = useBoardState();
  if (isTV) return null;
  if (board.mode !== "board" && prefix !== "lo" && prefix !== "lava")
    return null;
  const label = t("trainingLastOrders.setup.demo");
  return (
    <button
      type="button"
      className={prefix + "-icon"}
      onClick={onStart}
      title={label}
      aria-label={label}
    >
      <Play aria-hidden />
    </button>
  );
}
