import { useTVAim } from "../useTVAim";
import { isTV } from "@/tv";
import {
  memo,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
  type KeyboardEvent,
  type CSSProperties,
} from "react";
import { useTranslation } from "react-i18next";
import { DARTBOARD_NUMBERS } from "@/lib/trainingDartbot";
import {
  afloat,
  degrees,
  origin,
  polar,
  radius,
  shot,
  type Dart,
  type Point,
} from "./fleet";
import { solo, type Battle, type Strike } from "./game";
import { Contact, Hull, Sweep } from "./Ships";

const sectors = DARTBOARD_NUMBERS.map((number, i) => ({
  number,
  angle: i * 18,
  ...polar((i * Math.PI) / 10, 185.3),
}));
const Grid = memo(function Grid() {
  return (
    <>
      <circle
        r={radius}
        fill="#02111e"
        fillOpacity=".87"
        stroke="#299cd0"
        strokeWidth=".94"
      />
      <g fill="none" stroke="#21618a" strokeWidth=".58">
        {sectors.map(({ angle }) => (
          <path key={angle} d="M0 -15.9V-170" transform={`rotate(${angle - 9})`} />
        ))}
        {[6.35, 15.9, 99.4, 107.4, 162].map((r) => (
          <circle key={r} r={r} />
        ))}
      </g>
      {Array.from({ length: 100 }, (_, i) => (
        <path
          key={i}
          d={i % 5 === 0 ? "M0-169v2.9" : "M0-169v1.1"}
          transform={`rotate(${i * 3.6})`}
          fill="none"
          stroke="#54bdea"
          opacity=".53"
          strokeWidth=".56"
        />
      ))}
      <circle r="1.55" fill="#67ffe1" />
      <g className="fh-numbers">
        {sectors.map(({ number, x, y }) => (
          <text key={number} x={x} y={y + 5.25}>
            {number}
          </text>
        ))}
      </g>
    </>
  );
});

function Impact({ strike }: { strike: Strike }) {
  if (!strike.point) return null;
  const { x, y } = strike.point;
  const sunk = strike.ship && !afloat(strike.ship);
  const colour = strike.ship ? "#ffbb58" : "#a4f3ff";
  return (
    <g>
      {sunk && (
        <g
          transform={`translate(${strike.ship.x} ${strike.ship.y}) rotate(${degrees(strike.ship.angle)})`}
        >
          <g className="fh-wreck" style={{ color: "#ff8358" }}>
            <Hull kind={strike.ship.kind} damage={strike.ship.kind} />
          </g>
        </g>
      )}
      <g transform={`translate(${x} ${y})`} color={colour}>
        {[0, 1].map((n) => (
          <circle
            key={n}
            className="fh-blast"
            style={{ animationDelay: n * 90 + "ms" }}
            r={sunk ? 38 : strike.ship ? 26 : 18}
            fill="none"
            stroke="currentColor"
          />
        ))}
        {strike.ship && (
          <>
            <circle className="fh-flash" r={sunk ? 22 : 14} fill="#ff7506" />
            <circle className="fh-flash" r={sunk ? 13 : 8} fill="#fff5c3" />
          </>
        )}
        {Array.from({ length: sunk ? 33 : strike.ship ? 17 : 11 }, (_, i) => {
          const v = polar(
            i * 2.4,
            (sunk ? 44 : strike.ship ? 32 : 17) *
              (0.32 + 0.68 * Math.abs(Math.sin(i * 9.1))),
          );
          return (
            <rect
              key={i}
              className="fh-spray"
              width={i % 3 === 0 ? 2.3 : 1.45}
              height={i % 2 === 0 ? 3.5 : 1.5}
              rx=".6"
              fill={i % 3 === 0 ? "#fff" : i % 3 === 1 && strike.ship ? "#ff6a44" : colour}
              style={
                {
                  "--dx": v.x + "px",
                  "--dy": v.y + "px",
                  animationDelay: i * 2 + "ms",
                } as CSSProperties
              }
            />
          );
        })}
      </g>
    </g>
  );
}

function Marker({ strike }: { strike: Strike }) {
  if (!strike.point) return null;
  const { x, y } = strike.point;
  return (
    <g transform={`translate(${x} ${y})`}>
      {strike.ship && afloat(strike.ship) ? (
        <circle r="1.9" fill="#ffefab" stroke="#1b110d" strokeWidth=".65" />
      ) : strike.ship ? (
        <path
          d="M-2.9-2.9 2.9 2.9M-2.9 2.9 2.9-2.9"
          fill="none"
          stroke="#ff985a"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      ) : (
        <>
          <circle
            r="4.25"
            fill="#021828"
            stroke={strike.nearby ? "#ffcd81" : "#86cce9"}
            strokeWidth=".82"
          />
          <circle r="1.25" fill="#eefaff" />
        </>
      )}
    </g>
  );
}

function limit(point: Point) {
  const r = Math.hypot(point.x, point.y);
  const k = Math.min(1, (radius - 0.01) / (r || 1));
  return { x: point.x * k, y: point.y * k };
}

export function Radar({
  game,
  effect,
  onFire,
  locked = false,
  editing = false,
  initial,
}: {
  game: Battle;
  effect?: Strike | null;
  onFire?: (dart: Dart) => void;
  locked?: boolean;
  editing?: boolean;
  initial?: Point;
}) {
  const { t } = useTranslation();
  const clip = useId();
  const remote = useTVAim();
  const button = useRef<HTMLButtonElement>(null);
  const [aim, setAim] = useState<Point>(initial ?? origin);
  const [aiming, setAiming] = useState(!!initial);
  const captured = useRef<number | null>(null);
  const available = !!onFire;
  useLayoutEffect(() => {
    if (available && !editing) button.current?.focus({ preventScroll: true });
  }, [available, editing]);
  function point(e: PointerEvent<HTMLButtonElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    return limit({
      x: ((e.clientX - box.left) / box.width - 0.5) * 2 * radius,
      y: ((e.clientY - box.top) / box.height - 0.5) * 2 * radius,
    });
  }
  function move(e: PointerEvent<HTMLButtonElement>) {
    if (locked || !e.isPrimary) return;
    setAim(point(e));
    setAiming(true);
  }
  function key(e: KeyboardEvent<HTMLButtonElement>) {
    if (locked) return;
    const factor = remote.adjust(e);
    if (!factor) return;
    const step = isTV ? factor * 0.5 : e.shiftKey ? 14 : 3;
    const p = { ...aim };
    switch (e.key) {
      case "ArrowUp":
        p.y -= step;
        break;
      case "ArrowDown":
        p.y += step;
        break;
      case "ArrowLeft":
        p.x -= step;
        break;
      case "ArrowRight":
        p.x += step;
        break;
      case "Home":
        p.x = 0;
        p.y = 0;
        break;
      case "Escape":
        if (
          captured.current !== null &&
          e.currentTarget.hasPointerCapture(captured.current)
        )
          e.currentTarget.releasePointerCapture(captured.current);
        captured.current = null;
        setAiming(false);
        return;
      case " ":
      case "Enter":
        e.preventDefault();
        if (!e.repeat) {
          setAiming(false);
          onFire(shot(aim));
        }
        return;
      default:
        return;
    }
    e.preventDefault();
    setAiming(true);
    setAim(limit(p));
  }
  const distance = Math.round(Math.hypot(aim.x, aim.y));
  const label = shot(aim).label;
  const reticle = aiming && !locked && available;
  return (
    <div className="fh-radar">
      <svg className="fh-chart" viewBox="-196 -196 392 392" aria-hidden="true">
        <Grid />
        <Sweep />
        <defs>
          <clipPath id={clip}>
            <circle r={radius} />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clip})`}>
          {game.ships.map((s) => (
            <Contact
              key={s.id}
              ship={s}
              level={game.options.level}
              colour={game.players[s.owner].color}
              friendly={!solo(game) && s.owner === game.current}
            />
          ))}
        </g>
        {game.darts.map((d) => (
          <Marker key={d.id} strike={d} />
        ))}
        {effect && <Impact strike={effect} key={effect.id} />}
        {reticle && (
          <g color="#f0ff9a">
            <path
              d={`M0 0L${aim.x} ${aim.y}`}
              stroke="currentColor"
              strokeDasharray="1 3"
              strokeWidth=".68"
              opacity=".82"
            />
            <g transform={`translate(${aim.x} ${aim.y})`}>
              <circle r="7" stroke="currentColor" fill="#d5ef5327" strokeWidth=".84" />
              <path
                stroke="currentColor"
                d="M0-11v8M0 3v8M-11 0h8M3 0h8"
                strokeWidth="1.2"
              />
              <g
                transform={`translate(${Math.max(-124, Math.min(124, aim.x)) - aim.x} ${aim.y < -100 ? 21 : -21})`}
              >
                <rect
                  x="-33"
                  y="-8"
                  width="66"
                  height="16"
                  rx="5"
                  fill="#06131e"
                  stroke="currentColor"
                  strokeWidth=".6"
                />
                <text
                  textAnchor="middle"
                  fill="currentColor"
                  fontWeight="680"
                  y="3.1"
                  fontSize="9.5"
                >
                  {label} · {distance} mm
                </text>
              </g>
            </g>
          </g>
        )}
      </svg>
      {available && (
        <button
          ref={button}
          data-adjusting={remote.armed}
          className="fh-trigger"
          type="button"
          aria-disabled={locked}
          aria-label={t("trainingFleetHunter.aim", { segment: label, distance })}
          aria-keyshortcuts="ArrowLeft ArrowRight ArrowDown ArrowUp Enter Space"
          onKeyDown={key}
          onFocus={(e) => setAiming(!!initial || e.currentTarget.matches(":focus-visible"))}
          onBlur={() => {
            remote.reset();
            setAiming(false);
          }}
          onPointerDown={(e) => {
            if (locked || !e.isPrimary || e.button !== 0) return;
            captured.current = e.pointerId;
            e.currentTarget.setPointerCapture(e.pointerId);
            move(e);
          }}
          onPointerMove={move}
          onPointerLeave={() => {
            if (captured.current === null) setAiming(false);
          }}
          onPointerCancel={() => {
            captured.current = null;
            setAiming(false);
          }}
          onPointerUp={(e) => {
            if (
              !e.isPrimary ||
              e.button !== 0 ||
              captured.current !== e.pointerId ||
              !e.currentTarget.hasPointerCapture(e.pointerId)
            )
              return;
            captured.current = null;
            e.currentTarget.releasePointerCapture(e.pointerId);
            setAiming(false);
            if (!locked) onFire(shot(point(e)));
          }}
          onClick={(e) => {
            if (!locked && e.detail === 0) onFire(shot(aim));
          }}
        />
      )}
    </div>
  );
}
