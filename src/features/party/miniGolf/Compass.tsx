import { useTVAim } from "../useTVAim";
import { isTV } from "@/tv";
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { useTranslation } from "react-i18next";
import { DARTBOARD_NUMBERS } from "@/lib/trainingDartbot";
import type { Course, Point } from "./courses";
import {
  neutralPutt,
  powerPercent,
  simulate,
  sectorAngle,
  sectorAt,
  strokeAt,
  type Stroke,
} from "./physics";

const labels = DARTBOARD_NUMBERS.map((number, i) => {
  const a = sectorAngle(i);
  return { number, x: 112 * Math.cos(a), y: 112 * Math.sin(a), angle: i * 18 };
});

interface Props {
  size: number | string;
  putting?: boolean;
  cup?: { pin: Stroke; radius: number; depth: number };
  aim: Stroke;
  onAim: (shot: Stroke | null) => void;
  onStroke?: (shot: Stroke) => void;
  autoFocus?: boolean;
  preview?: boolean;
  aimLabel?: string;
}

export function Compass({
  size,
  putting = false,
  cup,
  aim,
  onAim,
  onStroke,
  autoFocus = false,
  preview = false,
  aimLabel,
}: Props) {
  const { t } = useTranslation();
  const [pointer, setPointer] = useState(false);
  const held = useRef<number | null>(null);
  const remote = useTVAim();
  const button = useRef<HTMLButtonElement>(null);
  const [keyboard, setKeyboard] = useState(false);
  const active = !!onStroke;
  const highlighted = preview || (active && (pointer || keyboard));
  const current = sectorAt(aim.angle);
  const power = powerPercent(aim, putting || !!cup);
  const clip = useId();
  const x = cup && 100 * cup.pin.power * Math.cos(cup.pin.angle);
  const y = cup && 100 * cup.pin.power * Math.sin(cup.pin.angle);
  const rx = cup && 100 * cup.radius;
  const ry = cup && rx * cup.depth;

  // The field is measured after this control mounts and can still be panning.
  useLayoutEffect(() => {
    if (autoFocus && active) button.current?.focus({ preventScroll: true });
  }, [active, autoFocus]);

  function at(event: PointerEvent<HTMLButtonElement>) {
    const b = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - b.left - b.width / 2,
      y = event.clientY - b.top - b.height / 2;
    const radius = Math.hypot(x, y) / (b.width / 2.5);
    return strokeAt(radius === 0 ? aim.angle : Math.atan2(y, x), radius);
  }
  function move(event: PointerEvent<HTMLButtonElement>) {
    if (!active) return;
    setPointer(true);
    setKeyboard(false);
    onAim(at(event));
  }
  function key(event: KeyboardEvent<HTMLButtonElement>) {
    if (!active) return;
    const factor = remote.adjust(event);
    if (!factor) return;
    const step = isTV ? factor * 0.25 : event.shiftKey ? 18 : 2;
    const radial = isTV ? factor / 340 : event.shiftKey ? 0.1 : 0.02;
    let angle = aim.angle,
      r = aim.power;
    switch (event.key) {
      case "Escape":
        if (held.current !== null && event.currentTarget.hasPointerCapture(held.current)) {
          event.currentTarget.releasePointerCapture(held.current);
          held.current = null;
        }
        setPointer(false);
        setKeyboard(false);
        onAim(null);
        return;
      case "ArrowRight":
        angle += (step * Math.PI) / 180;
        break;
      case "ArrowLeft":
        angle -= (step * Math.PI) / 180;
        break;
      case "ArrowUp":
        r += radial;
        break;
      case "ArrowDown":
        r -= radial;
        break;
      case "Home":
        r = 0;
        break;
      case "End":
        r = 1;
        break;
      case " ":
      case "Enter":
        event.preventDefault();
        if (!event.repeat) onStroke(aim);
        return;
      default:
        return;
    }
    event.preventDefault();
    setKeyboard(true);
    onAim(strokeAt(angle, r));
  }
  const content = (
    <svg viewBox="-125 -125 250 250" aria-hidden="true">
      {cup && (
        <defs>
          <mask
            id={clip}
            maskUnits="userSpaceOnUse"
            x="-125"
            y="-125"
            width="250"
            height="250"
          >
            <rect x="-125" y="-125" width="250" height="250" fill="white" />
            <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="black" />
            <circle r={rx / 3} fill="black" />
          </mask>
        </defs>
      )}
      <g mask={cup ? `url(#${clip})` : undefined}>
        <circle
          r="100"
          fill="#bdeaff"
          fillOpacity=".08"
          stroke="#fff9"
          strokeWidth=".8"
        />
        {labels.map(({ number, angle }) => (
          <path
            key={number}
            transform={`rotate(${angle})`}
            fill={
              highlighted && number === current
                ? "#ffe96b99"
                : angle % 36 === 0
                  ? "#ffffff19"
                  : "#ffffff55"
            }
            d="M0 0L-15.643 -98.769A100 100 0 0 1 15.643 -98.769Z"
          />
        ))}
        {[
          [97.65, 4.7],
          [60.82, 4.7],
          [7, 4.7],
        ].map(([r, width]) => (
          <circle key={r} r={r} fill="none" stroke="#f6ffff29" strokeWidth={width} />
        ))}
        {[95.3, 63.17, 58.47, 9.35, 3.74].map((r) => (
          <circle key={r} r={r} fill="none" stroke="#fff9" strokeWidth=".55" />
        ))}
      </g>
      {labels.map(({ number, x: left, y: top }) => {
        // Keep the number just outside the opening if the pin is near a double.
        const scale =
          cup && Math.hypot((left - x) / (rx + 8), (top - y) / (ry + 7)) < 1
            ? Math.max(1, (100 * cup.pin.power + rx + 9) / 112)
            : 1;
        return (
          <text
            x={left * scale}
            y={top * scale + 4.8}
            key={number}
            fill={highlighted && number === current ? "#ffe264" : "white"}
          >
            {number}
          </text>
        );
      })}
      {highlighted && (
        <g transform={`rotate(${(aim.angle * 180) / Math.PI})`}>
          <path
            d={`M6 0H${Math.max(7, aim.power * 100)}`}
            stroke="#143454"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <path
            d={`M6 0H${Math.max(7, aim.power * 100)}`}
            stroke="#fff25d"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <circle
            cx={aim.power * 100}
            r="4.6"
            fill="#ffe52e"
            stroke="#132f46"
            strokeWidth="1.5"
          />
        </g>
      )}
    </svg>
  );
  return (
    <div className="mg-aim" data-putting={!!cup} style={{ width: size }}>
      {content}
      {active && (
        <button
          type="button"
          className="mg-shoot"
          ref={button}
          data-adjusting={remote.armed}
          aria-label={aimLabel ?? t("trainingMiniGolf.aim", { hit: aim.label, power })}
          aria-keyshortcuts="ArrowLeft ArrowRight ArrowDown ArrowUp Enter Space"
          onPointerDown={(e) => {
            if (e.button !== 0 || !e.isPrimary) return;
            held.current = e.pointerId;
            e.currentTarget.setPointerCapture(e.pointerId);
            move(e);
          }}
          onPointerMove={move}
          onPointerLeave={() => {
            if (!keyboard && held.current === null) {
              setPointer(false);
              onAim(null);
            }
          }}
          onPointerCancel={() => {
            held.current = null;
            setPointer(false);
            onAim(null);
          }}
          onPointerUp={(e) => {
            if (
              e.button !== 0 ||
              !e.isPrimary ||
              !e.currentTarget.hasPointerCapture(e.pointerId)
            )
              return;
            held.current = null;
            const shot = at(e);
            e.currentTarget.releasePointerCapture(e.pointerId);
            setPointer(false);
            onAim(shot);
            onStroke(shot);
          }}
          onKeyDown={key}
          onFocus={(e) => setKeyboard(e.currentTarget.matches(":focus-visible"))}
          onBlur={() => {
            remote.reset();
            setKeyboard(false);
            if (!pointer) onAim(null);
          }}
          onClick={(e) => {
            if (e.detail === 0) onStroke(aim);
          }}
        />
      )}
      {highlighted && !cup && (
        <span className="mg-readout" aria-hidden>
          {aim.label} ·{" "}
          {isTV && active ? (aim.power * 170).toFixed(1) + " mm" : power + "%"}
        </span>
      )}
    </div>
  );
}

// The cup is the target. Manual play starts at a neutral point, without
// a preselected hole-out or a dotted line over the player's dart.
export function PuttCompass({
  size,
  pin,
  radius,
  depth = 1,
  onStroke,
}: Pick<Props, "size" | "onStroke"> & {
  pin: Stroke;
  radius: number;
  depth?: number;
}) {
  const [aim, setAim] = useState<Stroke | null>(null);
  return (
    <Compass
      size={size}
      cup={{ pin, radius, depth }}
      aim={aim ?? neutralPutt}
      onAim={setAim}
      onStroke={onStroke}
      autoFocus
    />
  );
}

// Use the same contacts as a real throw. Show the first bank, then leave
// the rest of the line to the player, especially on the pinball tables.
export function AimLine({
  pos,
  shot,
  course,
}: {
  pos: Point;
  shot: Stroke;
  course: Course;
}) {
  const { frames, impacts } = simulate(course, pos, shot);
  const contacts = impacts.filter((e) => e.kind !== "skip" && e.kind !== "cup");
  const bank = contacts[0];
  const until = Math.min(contacts[1]?.at ?? Infinity, (bank?.at ?? Infinity) + 320);
  const path = frames.slice(0, Math.ceil(until * 0.06) + 1);
  const end = path.at(-1);
  const points = path.map((p) => p.x + "," + p.y).join(" ");
  return (
    <g>
      <polyline
        points={points}
        fill="none"
        strokeWidth="5"
        stroke="#07264099"
        strokeDasharray="1 13"
        strokeLinecap="round"
      />
      <polyline
        points={points}
        fill="none"
        strokeWidth="3.3"
        stroke="#fffce1"
        strokeDasharray="1 13"
        strokeLinecap="round"
      />
      {bank && (
        <circle
          cx={bank.x}
          cy={bank.y}
          r="5"
          stroke="#183452"
          strokeWidth="1.5"
          fill="#ffe253"
        />
      )}
      <circle cx={end.x} cy={end.y} r="6" stroke="white" fill="#0b294766" strokeWidth="2" />
    </g>
  );
}
