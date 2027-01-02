import { memo, useEffect, useRef, type KeyboardEvent, type PointerEvent } from "react";
import { useTranslation } from "react-i18next";
import { DARTBOARD_NUMBERS } from "@/lib/trainingDartbot";
import { shotAt, type Shot } from "../dartPosition";
import { radius, reach, rings, type Stone } from "./physics";
import { colours } from "./view";

const labels = DARTBOARD_NUMBERS.map((number, i) => ({
  number, x: 113 * Math.sin(i * Math.PI / 10), y: -113 * Math.cos(i * Math.PI / 10), angle: i * 18,
}));
const scale = 100 / reach;

interface TargetProps {
  aim: Shot;
  stones: Stone[];
  onAim: (shot: Shot | null) => void;
  onThrow?: (shot: Shot) => void;
}

const Face = memo(function Face() {
  return (
    <svg viewBox="-125 -125 250 250" aria-hidden>
      <circle r="124" fill="#102741" />
      <circle r="100" fill="#385a7b" />
      {labels.map(({ angle, number, x, y }, i) => (
        <g key={number}>
          {i % 2 === 0 && (
            <path d="M0 0L-15.643 -98.769A100 100 0 0 1 15.643 -98.769Z" transform={`rotate(${angle})`} fill="#162e49" />
          )}
          <text x={x} y={y + 5} fill="white" textAnchor="middle">{number}</text>
        </g>
      ))}
      {rings.map((r, i) => (
        <circle key={r} r={rings[3 - i] * scale} fill={["#2982e4", "#e7f6ff", "#ef4053", "#ffffff"][i]} />
      ))}
      {labels.map(({ angle }, i) => (
        <g key={angle} transform={`rotate(${angle})`}>
          <path d="M0 0L-15.643 -98.769" stroke="#fff" opacity=".28" strokeWidth=".8" />
          <path d="M-15.27 -96.45A97.65 97.65 0 0 1 15.27 -96.45M-9.51 -60.07A60.82 60.82 0 0 1 9.51 -60.07"
            fill="none" stroke={i % 2 === 0 ? "#f44956" : "#20c6a2"} strokeWidth="4.7" />
        </g>
      ))}
      <circle r="9.35" fill="#12af8a" />
      <circle r="3.74" fill="#eb3744" />
    </svg>
  );
});

const Target = memo(function Target({ aim, stones, onAim, onThrow }: TargetProps) {
  const { t } = useTranslation();
  const held = useRef<number | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const interactive = !!onThrow;
  useEffect(() => {
    if (interactive && document.activeElement === document.body)
      button.current?.focus({ preventScroll: true });
  }, [interactive]);
  function at(e: PointerEvent<HTMLButtonElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width - 0.5) * 2.5;
    const y = ((e.clientY - box.top) / box.height - 0.5) * 2.5;
    const d = Math.max(1, Math.hypot(x, y) + 1e-6);
    return shotAt(x / d, y / d);
  }
  function key(e: KeyboardEvent<HTMLButtonElement>) {
    const step = e.shiftKey ? 0.12 : 0.025;
    let { x, y } = aim;
    switch (e.key) {
      case "ArrowDown": y += step; break;
      case "ArrowUp": y -= step; break;
      case "ArrowRight": x += step; break;
      case "ArrowLeft": x -= step; break;
      case "Home": x = 0; y = 0; break;
      case "Enter":
      case " ":
        e.preventDefault();
        if (!e.repeat) onThrow(aim);
        return;
      default: return;
    }
    e.preventDefault();
    const d = Math.max(1, Math.hypot(x, y) + 1e-6);
    onAim(shotAt(x / d, y / d));
  }
  return (
    <div className="curl-target">
      <Face />
      <div className="curl-spots" aria-hidden>
        {stones.map((s, i) => (
          <i key={i} style={{
            backgroundColor: colours[s.player], width: (radius * 80) / reach + "%",
            left: 50 + (s.x * 40) / reach + "%", top: 50 + (s.z * 40) / reach + "%",
          }} />
        ))}
        {aim.label !== "MISS" && (
          <b style={{ transform: `translate3d(${aim.x * 625 - 50}%, ${aim.y * 625 - 50}%, 0)` }} />
        )}
      </div>
      {onThrow && (
        <button
          type="button" className="curl-hit" ref={button}
          aria-label={t("trainingCurling.aim", { hit: aim.label })}
          aria-keyshortcuts="ArrowLeft ArrowRight ArrowDown ArrowUp Enter Space Home"
          onKeyDown={key}
          onClick={(e) => { if (!e.detail) onThrow(aim); }}
          onPointerDown={(e) => {
            if (e.button !== 0 || !e.isPrimary) return;
            held.current = e.pointerId;
            e.currentTarget.setPointerCapture(e.pointerId);
            onAim(at(e));
          }}
          onPointerMove={(e) => {
            if (e.pointerType === "mouse" || held.current === e.pointerId) onAim(at(e));
          }}
          onPointerLeave={() => { if (held.current === null) onAim(null); }}
          onPointerCancel={() => { held.current = null; onAim(null); }}
          onPointerUp={(e) => {
            if (held.current !== e.pointerId || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
            held.current = null;
            e.currentTarget.releasePointerCapture(e.pointerId);
            onThrow(at(e));
          }}
        />
      )}
    </div>
  );
});

export default Target;
