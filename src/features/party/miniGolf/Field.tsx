import {
  memo,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
import { isTV } from "@/tv";
import { depth, mix, type Course, type Point } from "./courses";
import { camera, paintGround, preloadLandscape, terrainBounds } from "./landscape";
import { Devices } from "./Devices";
import { AimLine, Compass, PuttCompass } from "./Compass";
import { defaultAim } from "./aim";
import type { Stroke } from "./physics";
import type { Putt } from "./putting";
import type { Play } from "./session";

const Ground = memo(function Ground({
  course,
  scale,
}: {
  course: Course;
  scale: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const b = terrainBounds(course);
  const left = Math.floor(b.left) - 32,
    top = Math.floor(b.top) - 42;
  const width = Math.ceil(b.width) + 64,
    height = Math.ceil(b.height) + (course.table ? 90 : 305);
  // Keep the static TV course in one canvas through the zoom and player
  // changes. Limit the largest pinball tables to 16 MiB of RGBA pixels.
  const quality = Math.min(
    2.6,
    isTV
      ? Math.sqrt((2048 * 2048) / (width * height))
      : Math.max(1.35, Math.ceil(window.devicePixelRatio * scale * 2) / 2),
  );
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !window.CanvasRenderingContext2D) return;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    let mounted = true;
    preloadLandscape().then((images) => {
      if (!mounted) return;
      ctx.setTransform(quality, 0, 0, quality, -left * quality, -top * quality);
      ctx.clearRect(left, top, width, height);
      paintGround(ctx, course, images);
    });
    return () => {
      mounted = false;
    };
  }, [course, quality, left, top, width, height]);
  return (
    <canvas
      aria-hidden
      ref={ref}
      className="mg-ground"
      width={Math.ceil(width * quality)}
      height={Math.ceil(height * quality)}
      style={{ left, top, width, height }}
    />
  );
});

function BallName({ name, scale }: { name: string; scale: number }) {
  return (
    <text
      y={-15 - 5 / scale}
      textAnchor="middle"
      fill="white"
      stroke="#092039"
      strokeWidth={4 / scale}
      strokeLinejoin="round"
      paintOrder="stroke"
      fontSize={16 / scale}
      fontWeight={750}
    >
      {name.length > 14 ? name.slice(0, 13) + "…" : name}
    </text>
  );
}

function Ball({
  name,
  pos,
  colour,
  play,
  speed,
  scale,
  putting,
}: {
  pos: Point;
  colour: string;
  play: Play | null;
  speed: number;
  scale: number;
  putting: boolean;
  name: string;
}) {
  const ball = useRef<SVGGElement>(null);
  const shadow = useRef<SVGEllipseElement>(null);
  const tail = useRef<SVGPolylineElement>(null);
  const spin = useRef<SVGGElement>(null);
  useLayoutEffect(() => {
    const flight = play?.flight;
    const place = (p: Point, height: number, size: number, rotation: number) => {
      size *= putting ? 0.82 : Math.max(1, 0.58 / scale);
      ball.current?.setAttribute(
        "transform",
        `translate(${p.x} ${p.y - (putting ? 0 : 3) - height}) scale(${size})`,
      );
      shadow.current?.setAttribute(
        "transform",
        `translate(${p.x + 2} ${p.y + 4}) scale(${size})`,
      );
      spin.current?.setAttribute("transform", `rotate(${rotation})`);
    };
    if (!flight || speed > 10) {
      place(pos, 0, flight?.sunk ? 0 : 1, 0);
      tail.current?.setAttribute("points", "");
      return;
    }
    const { frames, impacts, duration } = flight;
    const started = performance.now();
    const hops = impacts.filter((i) => i.kind === "skip");
    let id: number;
    function update(now: number) {
      const dt = Math.max(0, now - started) * speed;
      const index = Math.min(1, dt / duration) * (frames.length - 1);
      const i = Math.floor(index);
      const a = frames[i],
        b = frames[i + 1] ?? a;
      const p = { x: mix(a.x, b.x, index - i), y: mix(a.y, b.y, index - i) };
      const hop = hops.find((h) => dt > h.at && dt < h.at + 218);
      const height = hop ? 17 * Math.sin(((dt - hop.at) * Math.PI) / 218) : 0;
      const size = flight.sunk ? Math.min(1, Math.max(0, 1 - (dt - duration) / 155)) : 1;
      place(p, height, size, index * 24);
      const from = Math.max(0, i - 10 + Math.floor(Math.max(0, dt - duration) / 18));
      tail.current?.setAttribute(
        "points",
        frames
          .slice(from, i + 1)
          .map((p) => p.x + "," + p.y)
          .join(" "),
      );
      if (dt < duration + 240) id = requestAnimationFrame(update);
    }
    update(started);
    return () => cancelAnimationFrame(id);
  }, [pos, play, speed, scale, putting]);
  return (
    <>
      <defs>
        <radialGradient id="mg-ball" cx=".28" cy=".2" r=".86">
          <stop offset="0" stopColor="white" />
          <stop offset=".28" stopColor={colour} />
          <stop offset=".81" stopColor={colour} />
          <stop offset="1" stopColor="#0d193c" />
        </radialGradient>
      </defs>
      <polyline
        ref={tail}
        fill="none"
        stroke="#fff9"
        strokeWidth="5.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <ellipse ref={shadow} rx={11} ry={5.5} fill="#0716426b" />
      <g ref={ball}>
        <BallName name={name} scale={Math.max(scale, 0.58)} />
        <circle r="10.9" fill="#15243c" stroke="white" strokeWidth="1.8" />
        <circle r="10" fill="url(#mg-ball)" />
        <g ref={spin}>
          {[-4, 0, 4].map((y) => (
            <g key={y}>
              {[-4, 0, 4].map((x) => (
                <circle
                  key={x}
                  cx={x}
                  cy={y}
                  r={1.24}
                  fill="#0b183421"
                  stroke="#fff4"
                  strokeWidth=".7"
                />
              ))}
            </g>
          ))}
        </g>
        <ellipse cx="-3.3" cy="-4" rx={2.2} ry={2.8} fill="#fff9" />
      </g>
    </>
  );
}

function Sparks({ play, speed, colour }: { play: Play; speed: number; colour: string }) {
  if (speed > 10) return null;
  return (
    <>
      {play.flight.impacts.map((event, k) => {
        const win = event.kind === "cup";
        if (
          !win &&
          event.kind !== "spinner" &&
          event.kind !== "bumper" &&
          event.kind !== "sling" &&
          event.kind !== "rock"
        )
          return null;
        const n = win ? 40 : 8;
        return (
          <g key={k} transform={`translate(${event.x} ${event.y})`}>
            {Array.from({ length: n }, (_, i) => {
              const angle = i * 2.4;
              const length =
                (win ? 125 : 36) * (0.52 + 0.48 * Math.abs(Math.sin(i * 12.7)));
              const vars = {
                "--dx": Math.cos(angle) * length + "px",
                "--dy": (Math.sin(angle) - 0.55) * length + "px",
                animationDelay: event.at / speed + i * 1.6 + "ms",
              } as CSSProperties;
              return (
                <rect
                  key={i}
                  style={vars}
                  className="mg-spark"
                  width={win ? 6 : 3}
                  height={win ? 12 : 5}
                  rx={1.5}
                  fill={["white", "#ffda29", colour, "#40efff"][i % 4]}
                />
              );
            })}
          </g>
        );
      })}
    </>
  );
}

function ManualAim({
  pos,
  dial,
  size,
  course,
  onStroke,
}: {
  pos: Point;
  dial: Point;
  size: number;
  course: Course;
  onStroke: (shot: Stroke) => void;
}) {
  const [aim, setAim] = useState<Stroke | null>(null);
  return (
    <>
      {aim && (
        <svg aria-hidden className="mg-layer">
          <AimLine shot={aim} pos={pos} course={course} />
        </svg>
      )}
      <div className="mg-centre" style={{ left: dial.x, top: dial.y }}>
        <Compass
          size={size}
          aim={aim ?? defaultAim(course, pos)}
          onAim={setAim}
          onStroke={onStroke}
          autoFocus
        />
      </div>
    </>
  );
}

export interface FieldProps {
  name: string;
  others: { id: string; name: string; color: string; pos: Point }[];
  infoRef: RefObject<HTMLElement>;
  course: Course;
  putt: Putt<Point> | null;
  pos: Point;
  colour: string;
  play: Play | null;
  speed: number;
  sunk: boolean;
  showGuide: boolean;
  onStroke?: (shot: Stroke) => void;
}
export default function Field({
  name,
  others,
  infoRef,
  course,
  putt,
  pos,
  colour,
  play,
  speed,
  sunk,
  showGuide,
  onStroke,
}: FieldProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [area, setArea] = useState({
    w: 1100,
    h: 742,
    stacked: false,
    info: { width: 274, height: 165 },
  });
  useLayoutEffect(() => {
    const host = ref.current;
    if (!host || !window.ResizeObserver) return;
    const measure = () => {
      const rect = host.getBoundingClientRect();
      const panel = infoRef.current?.getBoundingClientRect();
      if (!rect.width || !rect.height || !panel) return;
      setArea({
        w: rect.width,
        h: rect.height,
        stacked: getComputedStyle(host).getPropertyValue("--stack").trim() === "1",
        info: { width: rect.right - panel.left, height: panel.bottom - rect.top },
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    if (infoRef.current) observer.observe(infoRef.current);
    return () => observer.disconnect();
  }, [infoRef]);
  const view = camera(
    course,
    putt?.start ?? pos,
    area.w,
    area.h,
    area.stacked,
    area.info,
    putt?.radius ?? null,
  );
  const size = (2.5 * view.wheel) / view.scale;
  const viewTime = play ? play.flight.duration / speed : 420;
  const [intro, setIntro] = useState(true);
  useEffect(() => {
    const id = setTimeout(() => setIntro(false), 450);
    return () => clearTimeout(id);
  }, []);
  return (
    <div
      ref={ref}
      className="mg-field"
      data-putting={!!putt}
      style={
        {
          "--ball": colour,
          "--dial-font": Math.max(14, view.wheel * 0.093) / view.scale + "px",
        } as CSSProperties
      }
    >
      <div
        className="mg-world"
        style={{
          transform: `translate(${view.x}px,${view.y}px) scale(${view.scale})`,
          transitionDuration: (intro && !play ? 0 : viewTime) + "ms",
        }}
      >
        <Ground course={course} scale={view.scale} />
        <Devices course={course} play={play} speed={speed} />
        {showGuide &&
          (putt ? (
            <div className="mg-centre" style={{ left: putt.start.x, top: putt.start.y }}>
              <PuttCompass
                size={size}
                pin={defaultAim(course, putt.start)}
                radius={course.cupRadius / putt.radius}
                depth={depth}
                onStroke={onStroke}
              />
            </div>
          ) : onStroke ? (
            <ManualAim
              pos={pos}
              dial={view.dial}
              size={size}
              course={course}
              onStroke={onStroke}
            />
          ) : (
            <div className="mg-centre" style={{ left: view.dial.x, top: view.dial.y }}>
              <Compass size={size} aim={defaultAim(course, pos)} onAim={() => {}} />
            </div>
          ))}
        <svg aria-hidden="true" className="mg-layer">
          {others.map(({ id, pos: other, color, name }, index) => {
            const row = [pos, ...others.slice(0, index).map((p) => p.pos)].filter(
              (p) =>
                Math.abs(p.x - other.x) * view.scale < 120 &&
                Math.abs(p.y - other.y) * view.scale < 24,
            ).length;
            return (
              <g key={id} transform={`translate(${other.x} ${other.y - 3})`}>
                <circle r={10} fill={color} stroke="white" strokeWidth={2} />
                <g transform={`translate(0 ${(-row * 21) / view.scale})`}>
                  <BallName name={name} scale={view.scale} />
                </g>
              </g>
            );
          })}
          {(!sunk || play) && (
            <Ball
              name={name}
              pos={pos}
              play={play}
              speed={speed}
              colour={colour}
              scale={view.scale}
              putting={!!putt}
            />
          )}
          {play && play.stroke.power > 0 && speed < 10 && (putt || !area.stacked) && (
            <g
              transform={`translate(${play.flight.frames[0].x} ${play.flight.frames[0].y}) rotate(${(play.stroke.angle * 180) / Math.PI})`}
            >
              <g
                className="mg-strike"
                transform={`scale(${view.wheel / view.scale / 100})`}
              >
                <circle r="100" fill="none" stroke="#ffffff70" strokeWidth="1" />
                <path d="M0 0 98.77-15.64A100 100 0 0 1 98.77 15.64Z" fill="#fff5a2a3" />
                <circle
                  cx={play.stroke.power * 100}
                  r="4.3"
                  fill="#ffe64e"
                  stroke="#16223e"
                  strokeWidth="1.3"
                />
              </g>
            </g>
          )}
          {play && <Sparks play={play} speed={speed} colour={colour} />}
        </svg>
      </div>
    </div>
  );
}
