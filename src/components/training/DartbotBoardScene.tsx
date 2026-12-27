import { memo } from "react";
import { DartboardSvg } from "@/components/training/DartboardSvg";
import DartProfile from "@/components/training/DartProfile";
import { DARTBOT_FLIGHT_MS } from "@/lib/dartbotTiming";
import type { DartbotThrow } from "@/lib/trainingDartbot";
import "@/components/training/dartbot.css";

interface DartbotBoardSceneProps {
  darts: DartbotThrow[];
  dangerNumbers: Set<number>;
  color: string;
  broadcast?: boolean;
  flightMs?: number;
}

const BoardFace = memo(DartboardSvg);

// Both SVGs share the same 200-unit viewBox as scoreDartbotPoint. Only a
// miss beyond the surround needs to be projected back onto the visible rim.
function Dart({
  dart,
  index,
  flightMs,
}: {
  dart: DartbotThrow;
  index: number;
  flightMs: number;
}) {
  const { x, y } = dart;
  const scale = 98 / Math.max(98, Math.hypot(x - 100, y - 100));
  const contactX = 100 + (x - 100) * scale;
  const contactY = 100 + (y - 100) * scale;
  // Fan adjacent flights apart without moving their contact points.
  const angle = -25 + (index - 1) * 13 + (contactY < 34 ? 27 : 0);
  return (
    <g transform={`translate(${contactX} ${contactY})`}>
      <circle
        r="2.4"
        fill="currentColor"
        stroke="#101113"
        strokeWidth="1.1"
        className="dartbot-contact"
        style={{ animationDelay: `${flightMs}ms` }}
      />
      <g transform={`rotate(${angle})`}>
        <g
          className="dartbot-flight"
          style={{ animationDuration: `${flightMs}ms` }}
        >
          <g transform="scale(.133)">
            <DartProfile />
          </g>
        </g>
      </g>
    </g>
  );
}

export default function DartbotBoardScene({
  darts,
  dangerNumbers,
  color,
  broadcast = false,
  flightMs = DARTBOT_FLIGHT_MS,
}: DartbotBoardSceneProps) {
  return (
    <div
      className="dartbot-scene"
      data-renderer="svg"
      data-broadcast={broadcast}
      aria-hidden="true"
    >
      <BoardFace
        dangerNumbers={dangerNumbers}
        className="dartbot-face max-w-none"
      />
      <svg viewBox="0 0 200 200" style={{ color }} focusable="false">
        {darts.map((dart, index) => (
          <Dart
            key={`${index}:${dart.x}:${dart.y}`}
            dart={dart}
            index={index}
            flightMs={flightMs}
          />
        ))}
      </svg>
    </div>
  );
}
