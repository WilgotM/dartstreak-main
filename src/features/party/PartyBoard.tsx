import { useId, useState, type KeyboardEvent, type MouseEvent } from "react";
import { useTranslation } from "react-i18next";
import { DARTBOARD_NUMBERS } from "@/lib/trainingDartbot";
import type {
  DartboardClickPoint,
  DartboardMarker,
} from "@/components/training/DartboardSvg";

// Same face and surround as scoreDartbotPoint. Keeping the face at radius 83
// lets us show real throws and simulated throws in one coordinate system.
const mm = 83 / 170;
const sin = Math.sin(Math.PI / 20);
const cos = Math.cos(Math.PI / 20);
const wedge = (inner: number, outer: number) =>
  `M${-inner * sin},${-inner * cos} L${-outer * sin},${-outer * cos}
   A${outer},${outer} 0 0 1 ${outer * sin},${-outer * cos} L${inner * sin},${-inner * cos}
   A${inner},${inner} 0 0 0 ${-inner * sin},${-inner * cos} Z`;
const sector = wedge(15.9 * mm, 83);
const bands = wedge(99.4 * mm, 107.4 * mm) + wedge(162 * mm, 83);
const center = { x: 100, y: 100 };
const distance = (x: number, y: number) => Math.hypot(x - 100, y - 100) / mm;

interface PartyBoardProps {
  danger?: number[];
  markers?: DartboardMarker[];
  onThrow?: (point: DartboardClickPoint) => void;
}

export default function PartyBoard({
  danger = [],
  markers = [],
  onThrow,
}: PartyBoardProps) {
  const { t } = useTranslation();
  const hintId = useId();
  const [aim, setAim] = useState(center);
  const [aiming, setAiming] = useState(false);

  const place = (x: number, y: number) => {
    if (Math.hypot(x - 100, y - 100) > 100) return;
    onThrow?.({ x, y, distance: distance(x, y) });
    setAim(center);
    setAiming(false);
  };

  const clickBoard = (event: MouseEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    place(
      ((event.clientX - rect.left) * 200) / rect.width,
      ((event.clientY - rect.top) * 200) / rect.height,
    );
  };

  const moveAim = (event: KeyboardEvent<SVGSVGElement>) => {
    const step = event.shiftKey ? 10 * mm : mm;
    const { x, y } = aim;
    switch (event.key) {
      case "Enter":
      case " ":
        event.preventDefault();
        if (!event.repeat) place(x, y);
        return;
      case "ArrowUp":
        aimAt(x, y - step);
        break;
      case "ArrowDown":
        aimAt(x, y + step);
        break;
      case "ArrowLeft":
        aimAt(x - step, y);
        break;
      case "ArrowRight":
        aimAt(x + step, y);
        break;
      case "Home":
        aimAt(100, 100);
        break;
      default:
        return;
    }
    event.preventDefault();
    function aimAt(x: number, y: number) {
      if (Math.hypot(x - 100, y - 100) <= 100) setAim({ x, y });
      setAiming(true);
    }
  };

  return (
    <>
      <svg
        viewBox="0 0 200 200"
        className="party-board"
        role={onThrow ? "button" : "img"}
        tabIndex={onThrow ? 0 : undefined}
        aria-label={
          onThrow
            ? t("party.board")
            : danger.length
              ? `${t("trainingRedZone.status.dangerNumbers")} ${danger.join(", ")}`
              : t("trainingRedZone.bullDecider.title")
        }
        aria-describedby={onThrow ? hintId : undefined}
        onClick={onThrow ? clickBoard : undefined}
        onKeyDown={onThrow ? moveAim : undefined}
        onFocus={() => setAiming(true)}
        onBlur={() => setAiming(false)}
      >
        <g
          transform="translate(100 100)"
          textAnchor="middle"
          dominantBaseline="central"
        >
          <circle
            r="99.55"
            fill="none"
            stroke="var(--hairline)"
            strokeWidth=".55"
          />
          {DARTBOARD_NUMBERS.map((number, index) => {
            const angle = (index * Math.PI) / 10;
            return (
              <g
                key={number}
                className="party-sector"
                data-red={danger.includes(number)}
              >
                <g
                  transform={`rotate(${index * 18})`}
                  stroke="var(--canvas)"
                  strokeWidth=".6"
                >
                  <path d={sector} />
                  <path d={bands} />
                </g>
                <text x={92 * Math.sin(angle)} y={-92 * Math.cos(angle)}>
                  {number}
                </text>
              </g>
            );
          })}
          <circle
            r={15.9 * mm}
            fill="#44766e"
            stroke="var(--canvas)"
            strokeWidth=".6"
          />
          <circle
            r={6.35 * mm}
            fill="var(--mint)"
            stroke="var(--canvas)"
            strokeWidth=".6"
          />
        </g>
        {markers.map(({ x, y, label, color }) => (
          <g key={label} transform={`translate(${x} ${y})`}>
            <circle
              r="5.25"
              fill={color}
              stroke="var(--canvas)"
              strokeWidth=".85"
            />
            <text
              fill="var(--canvas)"
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="6"
              fontWeight="700"
            >
              {label}
            </text>
          </g>
        ))}
        {onThrow && aiming && (
          <g
            transform={`translate(${aim.x} ${aim.y})`}
            fill="none"
            stroke="var(--ink)"
            strokeWidth=".8"
          >
            <circle r="5" />
            <path d="M-9 0H-2M2 0H9M0 -9V-2M0 2V9" />
          </g>
        )}
      </svg>
      {onThrow && (
        <span className="sr-only" id={hintId}>
          {t("party.keyboardHint")}
        </span>
      )}
      {onThrow && aiming && (
        <span className="sr-only" role="status">
          {t("trainingRedZone.bullDecider.distance", {
            distance: distance(aim.x, aim.y).toFixed(1),
          })}
        </span>
      )}
    </>
  );
}
