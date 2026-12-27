import { useEffect, useState } from "react";
import { Delete, Mic, MicOff, RotateCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { Multiplier } from "@/features/daily/useDailyRound";
import { useVoiceInput } from "@/hooks/useVoiceInput";

interface ScorePadProps {
  multiplier: Multiplier;
  setMultiplier: (multiplier: Multiplier) => void;
  record: (score: number) => void;
  undo: () => void;
  canUndo: boolean;
  inactive: boolean;
}

const numbers = Array.from({ length: 20 }, (_, index) => index + 1);

function VoiceButton({
  record,
  inactive,
}: Pick<ScorePadProps, "record" | "inactive">) {
  const { t } = useTranslation();
  const [hidden, setHidden] = useState(document.hidden);

  useEffect(() => {
    const onVisibilityChange = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  const { isListening, isSupported, needsRestart, toggleListening } =
    useVoiceInput({
      onScoreDetected: record,
      autoStart: false,
      disabled: hidden || inactive,
    });

  if (!isSupported) return null;
  const label = needsRestart
    ? t("daily.restartVoice")
    : isListening
      ? t("daily.stopVoice")
      : t("voice.tapToStart");
  const Icon = needsRestart ? RotateCw : isListening ? Mic : MicOff;
  return (
    <button
      type="button"
      className="daily-voice circle-button"
      title={label}
      aria-label={label}
      aria-pressed={isListening}
      disabled={hidden || inactive}
      onClick={toggleListening}
    >
      <Icon aria-hidden="true" size={20} />
    </button>
  );
}

export default function ScorePad({
  multiplier,
  setMultiplier,
  record,
  undo,
  canUndo,
  inactive,
}: ScorePadProps) {
  const { t } = useTranslation();
  const labels = [t("dartControls.single"), t("dartControls.double"), t("dartControls.triple")];
  return (
    <section className="daily-pad" aria-label={t("dartControls.inputMode")}>
      <div className="daily-pad-tools">
        <ToggleGroup
          type="single"
          className="daily-multipliers"
          aria-label={t("dartControls.multiplier")}
          value={String(multiplier)}
          onValueChange={(value) => {
            if (value) setMultiplier(Number(value) as Multiplier);
          }}
        >
          {labels.map((label, index) => (
            <ToggleGroupItem key={index} value={String(index + 1)}>
              {label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <VoiceButton record={record} inactive={inactive} />
      </div>
      <div className="daily-fields">
        {numbers.map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => record(value * multiplier)}
            aria-label={
              multiplier === 1
                ? undefined
                : `${labels[multiplier - 1]} ${value}`
            }
          >
            {value}
          </button>
        ))}
      </div>
      <div className="daily-actions">
        <button type="button" onClick={() => record(0)}>
          {t("trainingDartbot.miss")}
        </button>
        <button type="button" onClick={() => record(25)}>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <circle
              cx="8"
              cy="8"
              r="5.6"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            />
          </svg>
          25
        </button>
        <button
          type="button"
          onClick={() => record(50)}
          aria-label={`${t("dartControls.bull")} 50`}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" />
            <circle cx="8" cy="8" r="3.2" fill="currentColor" />
          </svg>
          50
        </button>
        <button
          type="button"
          onClick={undo}
          disabled={!canUndo}
          aria-label={t("dartControls.undo")}
          title={t("dartControls.undo")}
        >
          <Delete size={23} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
