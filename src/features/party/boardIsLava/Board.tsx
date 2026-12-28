import { isTV } from "@/tv";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { useTranslation } from "react-i18next";
import { DARTBOARD_NUMBERS } from "@/lib/trainingDartbot";
import { practiceDart } from "./aim";
import {
  currentPlayer,
  danger,
  dartLabel,
  neighbours,
  pointDart,
  scoreDart,
  target,
  type Dart,
  type Game,
  type Point,
} from "./game";
import type { mountScene, SceneState } from "./scene";
import "./board.css";

const segment = Math.PI / 10;
const position = (x: number, y: number) => ({
  left: 50 + 50 * x + "%",
  top: 50 + 50 * y + "%",
});

const sectorShape = (inner: number, outer: number) => {
  const s = Math.sin(segment / 2),
    c = Math.cos(segment / 2);
  return (
    "M" +
    -s * inner +
    " " +
    -c * inner +
    " L" +
    -s * outer +
    " " +
    -c * outer +
    " A" +
    outer +
    " " +
    outer +
    " 0 0 1 " +
    s * outer +
    " " +
    -c * outer +
    " L" +
    s * inner +
    " " +
    -c * inner +
    " A" +
    inner +
    " " +
    inner +
    " 0 0 0 " +
    -s * inner +
    " " +
    -c * inner +
    "Z"
  );
};
const wedge = sectorShape(15.9, 170);
const wires = sectorShape(99.4, 107.4) + sectorShape(162, 170);

// The lightweight face is playable during GPU startup, on older devices
// and after a context loss. It shares the same DOM target as the 3D scene.
function FlatBoard({ lava, darts, color }: SceneState) {
  return (
    <svg className="lava-flat" viewBox="-170 -170 340 340" aria-hidden>
      {DARTBOARD_NUMBERS.map(
        (number, i) =>
          !lava.includes(number) && (
            <g key={number} transform={"rotate(" + i * 18 + ")"}>
              <path
                d={wedge}
                fill={i % 2 ? "#716561" : "#403339"}
                stroke="#ff9031"
                strokeWidth="1.35"
              />
              <path d={wires} fill="#36180d40" stroke="#291814" strokeWidth="1.2" />
            </g>
          ),
      )}
      <circle r="15.9" fill="#512827" stroke="#ffac46" strokeWidth="1.3" />
      <circle r="6.35" fill="#ac3d1c" stroke="#ffca64" strokeWidth="1.4" />
      {darts.map(
        (d, i) =>
          d.points > 0 && (
            <circle
              key={i}
              cx={d.x * 170}
              cy={d.y * 170}
              r="5.6"
              fill={color}
              stroke="white"
              strokeWidth="1.6"
            />
          ),
      )}
    </svg>
  );
}

interface BoardProps {
  game: Game;
  feedback: SceneState["feedback"];
  paused: boolean;
  practice: boolean;
  manual: boolean;
  onThrow: (hit: Dart) => void;
}

export default function Board({
  game,
  feedback,
  paused,
  practice,
  manual,
  onThrow,
}: BoardProps) {
  const { t } = useTranslation();
  const canvas = useRef<HTMLCanvasElement>(null);
  const face = useRef<HTMLDivElement>(null);
  const control = useRef<HTMLButtonElement>(null);
  const view = useRef<ReturnType<typeof mountScene> | null>(null);
  const [loading, setLoading] = useState(
    isTV && !!window.WebGL2RenderingContext && !!window.ResizeObserver,
  );
  const [ready, setReady] = useState(false);
  const [showAim, setShowAim] = useState(false);
  const hint = useId();
  const lava = useMemo(() => danger(game), [game]);
  const safe = DARTBOARD_NUMBERS.filter((n) => !lava.includes(n));
  const [aim, setAim] = useState<Point>(() => target(safe[0] ?? 25));
  const player = currentPlayer(game);
  const rewards = feedback?.near ? neighbours(feedback.sector, lava) : [];
  const state = useMemo(
    () => ({ lava, darts: game.darts, color: player.color, feedback }),
    [lava, game.darts, player.color, feedback],
  );
  const last = useRef({ state, paused });
  useLayoutEffect(() => {
    last.current = { state, paused };
    view.current?.update(state, paused);
  }, [state, paused]);

  useEffect(() => {
    if (!window.WebGL2RenderingContext || !window.ResizeObserver) return;
    let active = true;
    const openedAt = performance.now();
    const timeout = window.setTimeout(() => setLoading(false), 5000);
    function finish(ok: boolean) {
      if (!active) return;
      window.clearTimeout(timeout);
      setLoading(false);
      setReady(ok);
    }
    void import("./scene")
      .then(({ mountScene }) => {
        if (!active) return;
        // Some browsers expose the constructor even with hardware acceleration
        // disabled. Probe the actual canvas before starting a renderer.
        const context = canvas.current.getContext("webgl2", {
          antialias: !isTV,
          alpha: false,
        });
        if (!context) return finish(false);
        const { state, paused } = last.current;
        view.current = mountScene(
          canvas.current,
          context,
          face.current,
          state,
          finish,
          openedAt,
        );
        view.current.update(state, paused);
      })
      .catch(() => {
        finish(false);
      });
    return () => {
      active = false;
      window.clearTimeout(timeout);
      view.current?.dispose();
      view.current = null;
    };
  }, []);

  useEffect(() => {
    // A replay, a bot finishing or a disappearing keypad button can leave
    // the browser focused on the document instead of a usable control.
    if (manual && document.activeElement === document.body) {
      control.current?.focus({ preventScroll: true });
    }
  }, [manual]);

  const throwAt = (p: Point) => {
    if (!manual || Math.hypot(p.x, p.y) > 1.005) return;
    onThrow(practice ? practiceDart(p) : pointDart(p));
    setShowAim(false);
  };
  function locate(event: MouseEvent<HTMLButtonElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: (2 * (event.clientX - rect.left)) / rect.width - 1,
      y: (2 * (event.clientY - rect.top)) / rect.height - 1,
    };
  }
  function move(event: KeyboardEvent<HTMLButtonElement>) {
    if (!manual) return;
    const step = (event.shiftKey ? 12 : 1.5) / 170;
    const { x, y } = aim;
    const moves: Record<string, Point> = {
      ArrowLeft: { x: x - step, y },
      ArrowRight: { x: x + step, y },
      ArrowUp: { x, y: y - step },
      ArrowDown: { x, y: y + step },
      Home: { x: 0, y: 0 },
    };
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      if (!event.repeat) throwAt(aim);
    } else if (moves[event.key]) {
      event.preventDefault();
      const p = moves[event.key];
      if (Math.hypot(p.x, p.y) <= 1) setAim(p);
      setShowAim(true);
    }
  }

  const aimHit = scoreDart(pointDart(aim), lava, game.darts);
  const aimLabel = dartLabel(aimHit, t("trainingDartbot.miss"));
  const hintText = safe.length
    ? t("trainingBoardIsLava.safeNumbers", { numbers: safe.join(", ") })
    : t("trainingBoardIsLava.bullOnly");
  const waitingForScene = loading && !feedback && !game.darts.length && !game.previous;
  return (
    <div
      className="lava-stage"
      data-ready={ready}
      data-start={!isTV && game.round === 1 && !game.darts.length && !game.previous}
    >
      {waitingForScene && (
        <div className="lava-loading" role="status">
          <strong>{t("trainingBoardIsLava.title")}</strong>
          <span>{t("common.loading")}</span>
        </div>
      )}
      <canvas ref={canvas} aria-hidden />
      <div className="lava-face" ref={face}>
        {!ready && !waitingForScene && <FlatBoard {...state} />}
        <div className="lava-numbers" aria-hidden>
          {DARTBOARD_NUMBERS.map((number, i) => (
            <span
              key={number}
              data-gone={lava.includes(number)}
              style={position(
                Math.sin(i * segment) * 1.129,
                -Math.cos(i * segment) * 1.129,
              )}
            >
              {number}
            </span>
          ))}
        </div>
        {rewards.length > 0 && (
          <div className="lava-neighbours" key={game.darts.length} aria-hidden>
            {rewards.map((number, i) => {
              const a = DARTBOARD_NUMBERS.indexOf(number) * segment;
              return (
                <span
                  key={number}
                  style={{
                    ...position(Math.sin(a) * 0.85, -Math.cos(a) * 0.85),
                    animationDelay: 0.12 + (i * 0.16) / rewards.length + "s",
                  }}
                >
                  +5
                </span>
              );
            })}
          </div>
        )}
        <span className="sr-only" id={hint}>
          {hintText} {manual && t("trainingBoardIsLava.keyboard")}
        </span>
        <button
          ref={control}
          type="button"
          className="lava-target"
          aria-label={
            manual
              ? t("trainingBoardIsLava.aim", { hit: aimLabel })
              : t("trainingBoardIsLava.board")
          }
          aria-describedby={hint}
          aria-disabled={!manual}
          tabIndex={manual ? 0 : -1}
          onClick={(e) => throwAt(e.detail ? locate(e) : aim)}
          onPointerMove={(e) => {
            if (!manual || e.pointerType === "touch") return;
            setAim(locate(e));
            setShowAim(true);
          }}
          onPointerLeave={() => setShowAim(false)}
          onFocus={(e) => setShowAim(e.currentTarget.matches(":focus-visible"))}
          onBlur={() => setShowAim(false)}
          onKeyDown={move}
        >
          {manual && showAim && (
            <span className="lava-reticle" style={position(aim.x, aim.y)} aria-hidden>
              <span data-safe={!!aimHit.points} data-above={aim.y > 0.66}>
                {aimLabel} ·{" "}
                {aimHit.points ? "+" + aimHit.points : t("trainingBoardIsLava.hitLava")}
              </span>
            </span>
          )}
        </button>
      </div>
    </div>
  );
}
