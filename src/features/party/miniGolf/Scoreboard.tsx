import { useEffect, useLayoutEffect, useRef, useState, type Ref } from "react";
import { useTranslation } from "react-i18next";
import { Crown, Flag, Check, Hand, MousePointer2 } from "lucide-react";
import { Logo } from "@/components/Logo";
import {
  courseOf,
  finishedHole,
  playerOf,
  standings,
  strokeLimit,
  takeout,
  total,
  visitLimit,
  visitOver,
  type Game,
  type Hole,
} from "./game";
import { terrainBounds } from "./landscape";
import { clamp, depth, distance, type Course, type Point } from "./courses";
import { nextTarget } from "./aim";
import { direction, powerPercent, sectorAt } from "./physics";
import { Panel } from "./Panels";
import type { Play } from "./session";

const twoDigits = (value: number) => String(value).padStart(2, "0");

export function MapLine({
  course,
  pos,
  colour,
}: {
  course: Course;
  pos: Point;
  colour: string;
}) {
  const { width, height, left, top } = terrainBounds(course);
  const project = ({ x, y }: Point) => [
    ((x - left - course.radius) * 178) / (width - 2 * course.radius) + 11,
    ((y - top - course.radius * depth) * 24) / (height - 2 * depth * course.radius) + 14,
  ];
  const [px, py] = project(pos);
  const x = clamp(px, 9, 191),
    y = clamp(py, 9, 38);
  const [endX, endY] = project(course.cup);
  return (
    <svg className="mg-map" viewBox="0 0 200 47" aria-hidden>
      <polyline
        strokeWidth="5.5"
        strokeLinejoin="round"
        strokeLinecap="round"
        fill="none"
        stroke="currentColor"
        points={course.path.map((p) => project(p).join(",")).join(" ")}
      />
      <path
        d={`M${endX} ${endY}v-13l9 3.5-9 3.5`}
        fill="#ffda40"
        stroke="#ffda40"
        strokeWidth="1.4"
      />
      <circle cx={x} cy={y} r={6.6} stroke="#111731" strokeWidth={2} fill="white" />
      <circle cx={x} cy={y} r={4.6} fill={colour} />
    </svg>
  );
}

export function HoleInfo({
  ref,
  game,
  automatic,
  play,
}: {
  ref: Ref<HTMLElement>;
  game: Game;
  automatic: boolean;
  play: Play | null;
}) {
  const { t } = useTranslation();
  const course = courseOf(game);
  const player = playerOf(game);
  const pos = play?.flight.frames[0] ?? player.pos;
  const target = nextTarget(course, pos);
  const near = distance(pos, course.cup) < course.radius * 1.7;
  const number = sectorAt(direction(pos, near ? course.cup : target));
  return (
    <aside ref={ref} className="mg-hole">
      <span>
        {t("trainingMiniGolf.hole", {
          index: twoDigits(game.hole + 1),
          length: twoDigits(game.courses.length),
        })}
      </span>
      <strong>{t("trainingMiniGolf.course." + course.name)}</strong>
      <div className="mg-guide">
        {course.table ? (
          t(near ? "trainingMiniGolf.soft" : "trainingMiniGolf.bend", { number })
        ) : (
          <>
            <span>
              {t(automatic ? "trainingMiniGolf.byNumber" : "trainingMiniGolf.byClick")}
            </span>
            <br />
            {t(near ? "trainingMiniGolf.soft" : "trainingMiniGolf.power")}
          </>
        )}
      </div>
      <MapLine course={course} pos={pos} colour={player.color} />
    </aside>
  );
}

type GolfVariant = "trainingMiniGolf" | "trainingMiniGolf3d";
interface ScoreProps {
  variant: GolfVariant;
  travelling: boolean;
  game: Game<Hole>;
  waiting: boolean;
  automatic: boolean;
  problem: string | null;
  missing: boolean;
  play: Play | null;
  onCard: () => void;
}

export function Scoreboard({
  variant,
  travelling,
  game,
  waiting,
  automatic,
  play,
  onCard,
  problem,
  missing,
}: ScoreProps) {
  const { t } = useTranslation();
  const current = useRef<HTMLLIElement>(null);
  const index = game.current;
  useLayoutEffect(() => {
    const row = current.current;
    const list = row?.parentElement;
    if (!list) return;
    // Only the player list should scroll, vertically on desktop and
    // horizontally when it moves above the course on smaller screens.
    const reveal = () => {
      const item = row.getBoundingClientRect(),
        box = list.getBoundingClientRect();
      if (item.top < box.top) list.scrollTop += item.top - box.top;
      else if (item.bottom > box.bottom) list.scrollTop += item.bottom - box.bottom;
      // Match the horizontal snap point so the previous player cannot
      // snap back to the middle and leave the new player cut off.
      if (item.left < box.left || item.right > box.right)
        list.scrollLeft += (item.left + item.right - box.left - box.right) / 2;
    };
    reveal();
    if (!window.ResizeObserver) return;
    const observer = new ResizeObserver(reveal);
    observer.observe(list);
    return () => observer.disconnect();
  }, [index]);
  const player = playerOf(game);
  const starts =
    !travelling && game.darts.length === 0 && !waiting && !problem && !missing && !play;
  const fresh = game.players.every((p) => !p.scores[game.hole]);
  const finale = courseOf(game).table && fresh;
  const arrival =
    variant === "trainingMiniGolf3d" &&
    fresh &&
    game.courses[game.hole - 1]?.world !== courseOf(game).world;
  return (
    <>
      {starts && (
        <div
          key={index + "-" + game.hole}
          role="status"
          className="mg-turn-call"
          data-table={!!courseOf(game).table}
        >
          {arrival && <span>{t("trainingMiniGolf.world." + courseOf(game).world)}</span>}
          {finale && <span>{t("trainingMiniGolf.finale")}</span>}
          <strong>{t("trainingLastOrders.ready", { player: player.name })}</strong>
        </div>
      )}
      <aside className="mg-scores">
        <img
          src={
            variant === "trainingMiniGolf"
              ? "/mini-golf/logo.webp"
              : "/mini-golf-3d/logo.webp"
          }
          alt={t(variant + ".title")}
          draggable={false}
        />
        <div className="mg-live" data-live={automatic && !problem && !missing}>
          <Logo />
          {automatic && <span>{t("scoring.name")}</span>}
        </div>
        <ol aria-label={t("trainingMiniGolf.scorecard")}>
          {game.players.map((p, i) => {
            const active = i === game.current;
            const finished = finishedHole(p, game.hole) && (!active || !play);
            const n = p.scores[game.hole];
            const remaining = visitLimit - game.darts.length;
            return (
              <li key={p.id} ref={active ? current : null} aria-current={active}>
                <button
                  type="button"
                  onClick={onCard}
                  title={t("trainingMiniGolf.scorecard")}
                >
                  <strong>
                    <i style={{ background: p.color }} />
                    <span>{p.name}</span>
                  </strong>
                  {active && (
                    <span
                      className="mg-lights"
                      aria-label={t("trainingMiniGolf.left", { count: remaining })}
                    >
                      {Array.from({ length: visitLimit }, (_, dart) => (
                        <i key={dart} data-used={dart < game.darts.length} />
                      ))}
                    </span>
                  )}
                  <span className="mg-total">
                    {t("trainingMiniGolf.total", { count: total(p) })}
                  </span>
                  <span className="mg-now">
                    {finished && p.sunk ? (
                      <>
                        <Check size={16} aria-hidden />
                        {t("trainingMiniGolf.strokes", { count: n })}
                      </>
                    ) : active &&
                      !play &&
                      !waiting &&
                      !problem &&
                      !missing &&
                      !visitOver(game) ? (
                      t(
                        p.botLevelId
                          ? "trainingDartbot.throwing"
                          : "trainingMiniGolf.yourTurn",
                      )
                    ) : (
                      t("trainingMiniGolf.shots", { count: n, max: strokeLimit })
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </aside>
    </>
  );
}

export function Handoff({ game, variant }: { game: Game<Hole>; variant: GolfVariant }) {
  const { t } = useTranslation();
  const next = takeout(game);
  return (
    <div className="mg-call mg-handoff" role="status">
      <strong>
        <Hand aria-hidden />
        {t("trainingMiniGolf.takeout")}
      </strong>
      {next.complete ? (
        <span>{t("trainingMiniGolf.seeResults")}</span>
      ) : next.current !== game.current ? (
        <span>{t("trainingLastOrders.next", { player: playerOf(next).name })}</span>
      ) : next.hole !== game.hole ? (
        <span>{t(variant + ".course." + courseOf(next).name)}</span>
      ) : null}
    </div>
  );
}

export function Feedback({
  game,
  play,
  speed,
}: {
  game: Game<Hole>;
  play: Play;
  speed: number;
}) {
  const { t } = useTranslation();
  const [ended, setEnded] = useState(false);
  const [skipped, setSkipped] = useState(false);
  const [hits, setHits] = useState(0);
  const { stroke, flight } = play;
  const n = playerOf(game).scores[game.hole];
  useEffect(() => {
    const timers = [window.setTimeout(() => setEnded(true), flight.duration / speed)];
    for (const e of flight.impacts) {
      if (e.kind === "skip")
        timers.push(window.setTimeout(() => setSkipped(true), e.at / speed));
      if (["bumper", "sling", "spinner", "belt"].includes(e.kind))
        timers.push(window.setTimeout(() => setHits((value) => value + 1), e.at / speed));
    }
    return () => timers.forEach(clearTimeout);
  }, [flight, speed]);
  const sunk = flight.sunk && ended;
  const limit = n === strokeLimit && ended && !sunk;
  return (
    <div
      className="mg-call mg-feedback"
      data-sunk={sunk}
      data-table={!!courseOf(game).table}
      role="status"
    >
      <strong key={String(sunk)}>
        {sunk
          ? t(n === 1 ? "trainingMiniGolf.ace" : "trainingMiniGolf.sunk")
          : limit
            ? t("trainingMiniGolf.limit")
            : !stroke.power
              ? t("trainingMiniGolf.miss")
              : ended && flight.lost
                ? t("trainingMiniGolf3d.lost")
                : skipped
                  ? t("trainingMiniGolf.skip")
                  : stroke.label + " · " + powerPercent(stroke) + "%"}
      </strong>
      {sunk ? (
        <span>
          {playerOf(game).name} · {t("trainingMiniGolf.strokes", { count: n })}
        </span>
      ) : (
        !!stroke.power &&
        !limit && (
          <div aria-hidden className="mg-power">
            <i style={{ width: powerPercent(stroke) + "%" }} />
          </div>
        )
      )}
      {hits > 1 && !sunk && !limit && (
        <span key={hits} className="mg-combo">
          {t("trainingMiniGolf.chain", { count: hits })}
        </span>
      )}
    </div>
  );
}
export function ManualHint() {
  const { t } = useTranslation();
  return (
    <div className="mg-manual-hint" aria-hidden>
      <MousePointer2 size={16} />
      {t("trainingMiniGolf.manualHint")}
    </div>
  );
}

export function Results({
  variant,
  game,
  onRestart,
  onMenu,
  onCard,
}: {
  game: Game<Hole>;
  variant: GolfVariant;
  onRestart: () => void;
  onMenu: () => void;
  onCard: () => void;
}) {
  const { t } = useTranslation();
  const rows = standings(game);
  const solo = rows.length === 1;
  const tied = rows[1]?.rank === 1;
  const top = rows[0];
  return (
    <section className="mg-results">
      <div
        className="mg-summary"
        tabIndex={0}
        role="region"
        aria-label={t("trainingMiniGolf.complete")}
      >
        <p>
          {t(variant + ".title")} &nbsp; / &nbsp; {t("trainingMiniGolf.complete")}
        </p>
        <div className="mg-victory">
          <Crown size={52} aria-hidden fill="currentColor" />
          <h1>
            {solo
              ? t("trainingMiniGolf.solo")
              : tied
                ? t("trainingMiniGolf.tie")
                : t("trainingLastOrders.winner", { player: top.player.name })}
          </h1>
          <span>
            {t("trainingMiniGolf.strokes", { count: top.strokes })} ·{" "}
            {t("trainingMiniGolf.holes", { count: game.courses.length })}
          </span>
        </div>
        <div className="mg-rank mg-columns">
          <span>{t("trainingMiniGolf.rank")}</span>
          <span>{t("trainingMiniGolf.player")}</span>
          <span />
          <span>{t("trainingMiniGolf.score")}</span>
        </div>
        <ol>
          {rows.map(({ player: p, strokes, rank }) => (
            <li key={p.id} className="mg-rank" data-first={rank === 1}>
              <span>{twoDigits(rank)}</span>
              <strong>
                <i style={{ background: p.color }} />
                {p.name}
              </strong>
              <span>{rank === 1 && !solo ? t("trainingMiniGolf.winner") : ""}</span>
              <b>{strokes}</b>
            </li>
          ))}
        </ol>
      </div>
      <div className="mg-result-actions">
        <button type="button" className="mg-restart" onClick={onRestart} autoFocus>
          {t("trainingLastOrders.playAgain")}
        </button>
        <button type="button" onClick={onCard}>
          {t("trainingMiniGolf.scorecard")}
        </button>
        <button type="button" onClick={onMenu}>
          {t("trainingLastOrders.menu")}
        </button>
      </div>
    </section>
  );
}

export function Scorecard({
  game,
  variant,
  onClose,
}: {
  game: Game<Hole>;
  variant: GolfVariant;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Panel className="mg-card" title={t("trainingMiniGolf.scorecard")} onClose={onClose}>
      <p>{t("trainingMiniGolf.lowWins")}</p>
      <div
        className="mg-card-scroll"
        tabIndex={0}
        role="region"
        aria-label={t("trainingMiniGolf.scorecard")}
      >
        <table>
          <thead>
            <tr>
              <th scope="col">{t("trainingMiniGolf.player")}</th>
              {game.courses.map((c, i) => (
                <th
                  key={i}
                  data-world={c.world}
                  scope="col"
                  title={t(variant + ".course." + c.name)}
                >
                  {c.table ? (
                    <Flag aria-label={t("trainingMiniGolf.finale")} size={17} />
                  ) : (
                    i + 1
                  )}
                </th>
              ))}
              <th scope="col">{t("trainingMiniGolf.score")}</th>
            </tr>
          </thead>
          <tbody>
            {game.players.map((p) => (
              <tr key={p.id}>
                <th scope="row">
                  <i style={{ background: p.color }} />
                  {p.name}
                </th>
                {p.scores.map((n, i) => (
                  <td
                    key={i}
                    data-ace={n === 1 && (game.complete || i < game.hole || p.sunk)}
                  >
                    {n || "–"}
                  </td>
                ))}
                <td>{total(p)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mg-card-key">
        <i />
        {t("trainingMiniGolf.ace")}
      </p>
    </Panel>
  );
}
