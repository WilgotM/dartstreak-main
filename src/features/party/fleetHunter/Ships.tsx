import { memo, type CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import {
  afloat,
  bearing,
  circle,
  degrees,
  hulls,
  shipName,
  tolerance,
  type Ship,
  type Class,
  type Level,
} from "./fleet";

export function Hull({ kind, damage = 0 }: { kind: Class; damage?: number }) {
  return (
    <g fill="currentColor" stroke="currentColor" strokeLinejoin="round" strokeWidth=".87">
      <polygon points={hulls[kind].map((p) => p.join(",")).join(" ")} fill="#061827" />
      <polygon points={hulls[kind].map((p) => p.join(",")).join(" ")} fillOpacity=".31" />
      {kind === 1 && <path d="M-5-2H0L3 0 0 2H-5Z" fillOpacity=".65" strokeWidth=".4" />}
      {kind === 2 && (
        <>
          <path d="M-11 0H10" fill="none" strokeWidth="1.2" />
          <rect x="-4" y="-2.5" width="6" height="5" rx="1" stroke="none" />
          <path d="M-11-3V3" strokeWidth=".75" />
        </>
      )}
      {kind === 3 && (
        <>
          <path d="M-19-1H18" strokeDasharray="4.3 4.2" strokeWidth=".88" />
          <path d="M-19-4H16M-19 4H16" opacity=".58" strokeWidth=".35" />
          <rect x="-3" y="1.4" width="10" height="3" stroke="none" />
        </>
      )}
      {Array.from({ length: damage }, (_, i) => (
        <g key={i} transform={`translate(${(i - (kind - 1) / 2) * 14},0)`}>
          <circle r="3.1" fill="#341411" stroke="none" />
          <path
            d="M-2.6-2.6 2.6 2.6M-2.6 2.6 2.6-2.6"
            stroke="#ff9d62"
            strokeWidth="1.15"
            strokeLinecap="round"
          />
        </g>
      ))}
    </g>
  );
}
export function ShipIcon({ kind }: { kind: Class }) {
  return (
    <svg
      viewBox={kind === 1 ? "-11 -7 22 14" : kind === 2 ? "-18 -7 36 14" : "-25 -7 50 14"}
      aria-hidden
    >
      <Hull kind={kind} />
    </svg>
  );
}

export function Legend() {
  const { t } = useTranslation();
  return (
    <div className="fh-legend">
      <h2>{t("trainingFleetHunter.legend")}</h2>
      {([1, 2, 3] as const).map((kind) => (
        <div key={kind}>
          <ShipIcon kind={kind} />
          <span>
            {t("trainingFleetHunter." + shipName[kind])} ·{" "}
            {t("trainingFleetHunter.hits", { count: kind })}
          </span>
        </div>
      ))}
    </div>
  );
}

const cycle = 4.8;
const start = 0.36;

// Use one clock for both the moving beam and every echo. No animation
// frame needs to trigger a React render. The beam starts above the 20.
export const Sweep = memo(function Sweep({ preview = false }: { preview?: boolean }) {
  const tail = preview ? 56 : 41;
  const segments = 32;
  return (
    <g
      className="fh-beam"
      style={{ animationDuration: cycle + "s", animationDelay: -cycle * start + "s" }}
    >
      {Array.from({ length: segments }, (_, i) => {
        const a = i / segments;
        const end = ((tail / segments + 0.1) * Math.PI) / 180;
        return (
          <path
            key={i}
            transform={`rotate(${(-tail * (i + 1)) / segments})`}
            d={`M0 0V-169.5L${Math.sin(end) * 169.5} ${-Math.cos(end) * 169.5}Z`}
            fill="#50ffcd"
            opacity={(preview ? 0.47 : 0.21) * (1 - a) ** 2}
          />
        );
      })}
      <path d="M0 0V-170" stroke="#32efce" opacity=".23" strokeWidth="3.4" />
      <path d="M0 0V-170" stroke="#77ffe0" strokeWidth={preview ? 1.8 : 1} />
      <circle cy="-169.5" r={preview ? 1.9 : 1.3} fill="#b9fff3" />
    </g>
  );
});

export const Contact = memo(function Contact({
  ship,
  colour,
  level,
  preview = false,
  friendly = false,
  visible = true,
}: {
  ship: Ship;
  colour: string;
  level: Level;
  preview?: boolean;
  friendly?: boolean;
  visible?: boolean;
}) {
  const phase = bearing(ship) / circle;
  const style = {
    color: colour,
    animationDuration: cycle + "s",
    animationDelay: -cycle * (start + 1 - phase) + "s",
  } as CSSProperties;
  // Keep the animation clock running after a sinking. Undoing or editing
  // that dart must reveal the ship in sync with the next sweep.
  return (
    <g
      transform={`translate(${ship.x} ${ship.y})`}
      visibility={visible && afloat(ship) ? "visible" : "hidden"}
    >
      <g
        className={preview ? "fh-preview-ship" : ship.damage ? "fh-echo fh-known" : "fh-echo"}
        style={style}
      >
        {tolerance[level] > 0 && (
          <circle
            r={tolerance[level]}
            fill="#ffc365"
            fillOpacity=".033"
            stroke="#ffc879"
            strokeWidth={preview ? 1.25 : 0.74}
            strokeOpacity={preview ? 0.85 : 0.78}
          />
        )}
        <g transform={`rotate(${degrees(ship.angle)})`}>
          <Hull kind={ship.kind} damage={ship.damage} />
          {friendly && afloat(ship) && (
            <path
              className="fh-own"
              transform={`translate(${4 - ship.kind * 8} 0)`}
              d="M-1 -3.4 -3 3.4 M2 -3.4 0 3.4"
              stroke="#fff"
              strokeWidth="1.55"
            />
          )}
          {!preview && (
            <g
              stroke="currentColor"
              strokeWidth=".5"
              strokeLinecap="round"
              opacity=".64"
              transform={`translate(${-ship.kind * 8.15} 0)`}
            >
              <path d="M-1-3.8 -7-5M-2-2 -10-3M-1 3.8 -7 5M-2 2 -10 3" />
            </g>
          )}
        </g>
      </g>
    </g>
  );
});
