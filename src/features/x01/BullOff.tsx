import { useBoard } from "@/features/scoring/useBoard";
import {
  useEffect,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { useTranslation } from "react-i18next";
import { ArrowRight } from "lucide-react";
import { DartboardSvg } from "@/components/training/DartboardSvg";
import { DARTBOT_THROW_INTERVAL_MS } from "@/lib/dartbotTiming";
import {
  getDartbotLevel,
  scoreDartbotPoint,
  simulateDartbotBull,
  type DartbotThrow,
} from "@/lib/trainingDartbot";
import type { X01Player } from "@/lib/x01Match";

const NO_DANGER = new Set<number>();
const CENTRE = { x: 100, y: 100 };
const MM_PER_UNIT = 170 / 83;
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

// Two players in the same bull ring throw again, even if one is nearer
// the centre. Outside both rings the actual distance decides the result.
const rank = ({ distance }: DartbotThrow) =>
  distance <= 6.35 ? 0 : distance <= 15.9 ? 1 : distance;

interface BullOffProps {
  playerName: string;
  levelId: number;
  paused: boolean;
  onImpact: () => void;
  onStart: (starter: X01Player) => void;
}

export default function BullOff({
  playerName,
  levelId,
  paused,
  onImpact,
  onStart,
}: BullOffProps) {
  const { t, i18n } = useTranslation();
  const [human, setHuman] = useState<DartbotThrow | null>(null);
  const [bot, setBot] = useState<DartbotThrow | null>(null);
  const [cursor, setCursor] = useState(CENTRE);
  const [needsMark, setNeedsMark] = useState(false);
  const [needsClear, setNeedsClear] = useState(false);
  const { ready: boardReady, automatic: boardSelected } = useBoard({
    enabled: !paused && !human && !needsMark,
    onDart: (dart) => {
      setNeedsClear(true);
      // A segment alone cannot resolve distances outside the bull rings.
      if (!dart.point) {
        setNeedsMark(true);
        return;
      }
      const hit = { ...dart, ...dart.point };
      setHuman((previous) => previous ?? hit);
    },
    onClear: () => setNeedsClear(false),
  });
  const waiting = boardSelected && needsClear;
  const automatic = boardReady && !needsMark;
  const ready = !!human && !!bot;
  const tie = ready && Math.abs(rank(human) - rank(bot)) < 0.1;
  const starter: X01Player = ready && rank(human) < rank(bot) ? "human" : "bot";
  const names = { human: playerName, bot: t("trainingDartbot.name") };
  const measure = new Intl.NumberFormat(i18n.language, {
    style: "unit",
    unit: "millimeter",
    maximumFractionDigits: 1,
  });
  const result = tie
    ? t("x01.bullTie")
    : t("x01.startsResult", { name: names[starter] });
  const status = ready
    ? result
    : human
      ? t("trainingDartbot.throwing")
      : t(automatic ? "x01.throwBull" : "x01.markBull");

  useEffect(() => {
    if (!human || bot || paused) return;
    const timer = window.setTimeout(() => {
      setBot(simulateDartbotBull(getDartbotLevel(levelId)));
      onImpact();
    }, DARTBOT_THROW_INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [bot, human, levelId, onImpact, paused]);

  const mark = (event: MouseEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const keyboard = event.detail === 0 && !event.clientX && !event.clientY;
    const x = keyboard
      ? cursor.x
      : ((event.clientX - rect.left) / rect.width) * 200;
    const y = keyboard
      ? cursor.y
      : ((event.clientY - rect.top) / rect.height) * 200;
    if (Math.hypot(x - 100, y - 100) <= 100) {
      setHuman(
        scoreDartbotPoint((x - 100) * MM_PER_UNIT, (y - 100) * MM_PER_UNIT),
      );
    }
  };

  const move = (event: KeyboardEvent<HTMLButtonElement>) => {
    const direction = ARROWS[event.key];
    if (!direction) return;
    event.preventDefault();
    const step = event.shiftKey ? 5 : 1;
    const next = {
      x: cursor.x + direction[0] * step,
      y: cursor.y + direction[1] * step,
    };
    if (Math.hypot(next.x - 100, next.y - 100) <= 100) setCursor(next);
  };

  return (
    <section className="x01-bull" aria-labelledby="x01-bull-title">
      <div className="x01-bull-intro">
        <h1 className="page-title" id="x01-bull-title">
          {t("x01.bullOff")}
        </h1>
        {!automatic && !human && !needsMark && (
          <p>{t("x01.bullInstructions")}</p>
        )}
      </div>
      <button
        type="button"
        className="x01-bull-target"
        aria-label={t("x01.markBull")}
        aria-describedby="x01-bull-keys"
        onClick={mark}
        onKeyDown={move}
        disabled={paused || !!human || automatic}
      >
        <DartboardSvg
          className="max-w-none"
          dangerNumbers={NO_DANGER}
          markers={[
            ...(human ? [{ ...human, color: "#276d61", label: "1" }] : []),
            ...(bot ? [{ ...bot, color: "#373a45", label: "2" }] : []),
          ]}
        />
        <svg className="x01-crosshair" viewBox="0 0 200 200" aria-hidden="true">
          <circle
            cx={cursor.x}
            cy={cursor.y}
            r="3"
            fill="none"
            stroke="#101113"
            strokeWidth="2"
          />
          <circle cx={cursor.x} cy={cursor.y} r="3" fill="none" stroke="#fff" />
        </svg>
      </button>
      <span className="sr-only" id="x01-bull-keys">
        {t("xgame.bullKeyboard")}
      </span>
      <div className="x01-bull-result">
        <ol>
          {[human, bot].map((dart, index) => (
            <li key={index}>
              <span>{index + 1}</span>
              <bdi>{index === 0 ? playerName : names.bot}</bdi>
              <strong>{dart ? measure.format(dart.distance) : "–"}</strong>
            </li>
          ))}
        </ol>
        <p role="status">{status}</p>
        {waiting && human && <p role="status">{t("x01.removeDarts")}</p>}
        {ready && (
          <button
            type="button"
            className="pill"
            disabled={paused || waiting}
            onClick={() => {
              if (!tie) {
                onStart(starter);
                return;
              }
              setNeedsMark(false);
              setNeedsClear(false);
              setHuman(null);
              setBot(null);
              setCursor(CENTRE);
            }}
          >
            {t(tie ? "x01.throwAgain" : "x01.startMatch")}
            <ArrowRight size={19} aria-hidden="true" />
          </button>
        )}
      </div>
    </section>
  );
}
