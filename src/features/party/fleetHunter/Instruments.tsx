import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import { Logo } from "@/components/Logo";
import { afloat, shipName } from "./fleet";
import {
  active,
  lastShot,
  perTurn,
  solo,
  standings,
  turnOver,
  type Battle,
  type Captain,
  type Strike,
} from "./game";
import { Legend, ShipIcon } from "./Ships";
import type useBattle from "./useBattle";

type Session = ReturnType<typeof useBattle>;
const tint = (p: Captain) => ({ "--captain": p.color }) as CSSProperties;
const accuracy = (p: Captain) => Math.round((p.points / Math.max(1, p.throws)) * 100);

export function FleetList({ game }: { game: Battle }) {
  const { t } = useTranslation();
  const list = useRef<HTMLOListElement>(null);
  const { current } = game;
  // Move only the roster, never the containing match or the viewport.
  useLayoutEffect(() => {
    const box = list.current;
    const player = box?.children[current] as HTMLElement | undefined;
    if (!box || !player) return;
    function show() {
      const p = player.getBoundingClientRect();
      const b = box.getBoundingClientRect();
      if (p.top < b.top || p.bottom > b.bottom) box.scrollTop += p.top - b.top - 8;
      if (p.left < b.left || p.right > b.right) box.scrollLeft += p.left - b.left - 8;
    }
    show();
    window.addEventListener("resize", show);
    return () => window.removeEventListener("resize", show);
  }, [current]);
  return (
    <aside className="fh-left" aria-label={t("trainingFleetHunter.fleets")}>
      <h1>
        <img
          src="/fleet-hunter/logo.webp"
          alt={t("trainingFleetHunter.title")}
          draggable={false}
        />
      </h1>
      <ol
        className="fh-fleets"
        ref={list}
        data-many={game.players.length > 5}
        aria-label={t("trainingFleetHunter.fleets")}
      >
        {game.players.map((p, i) => (
          <li key={p.id} style={tint(p)} aria-current={i === game.current} data-out={!p.ships}>
            <i aria-hidden />
            <div>
              <strong title={p.name}>{p.name}</strong>
              <small>
                {p.ships
                  ? t("trainingFleetHunter.ships", { count: p.ships })
                  : t("trainingFleetHunter.out")}{" "}
                · {t("trainingFleetHunter.points", { count: p.points })}
              </small>
            </div>
          </li>
        ))}
      </ol>
      <Legend />
    </aside>
  );
}

export function Banner({ session }: { session: Session }) {
  const { t } = useTranslation();
  const { game, waiting, missing, effect, problem } = session;
  const dart = effect ?? lastShot(game);
  const ship = dart?.ship;
  const shooter = active(game);
  const shooterReady = t("trainingLastOrders.ready", { player: shooter.name });
  const takingOut = waiting && !effect;
  const hit =
    ship &&
    (afloat(ship)
      ? t("trainingFleetHunter.hit", { damage: ship.damage, needed: ship.kind })
      : t("trainingFleetHunter.sunk"));
  const info = missing
    ? t("trainingLastOrders.unread", { index: game.darts.length + 1 })
    : takingOut
      ? t("scoring.takeout")
      : problem && !effect
        ? t("scoring." + problem)
        : !dart
          ? shooterReady
          : dart.friendly
            ? t(
                afloat(ship)
                  ? "trainingFleetHunter.friendlyHit"
                  : "trainingFleetHunter.friendlySunk",
              )
            : ship
              ? dart.eliminated && !solo(game)
                ? t("trainingFleetHunter.eliminated", {
                    player: game.players[ship.owner].name,
                  })
                : hit
              : t(
                  dart.nearby
                    ? "trainingFleetHunter.close"
                    : dart.point
                      ? "trainingFleetHunter.splash"
                      : "trainingFleetHunter.missed",
                );
  const tone =
    missing || problem
      ? "alert"
      : takingOut
        ? "takeout"
        : !dart
          ? "ready"
          : dart.friendly
            ? "alert"
            : ship
              ? "hit"
              : "water";
  return (
    <div role="status" aria-atomic="true" className="fh-banner" data-tone={tone}>
      <strong key={game.visit + "-" + game.count + tone} title={info}>
        {info}
      </strong>
      {dart && ship && !takingOut && !missing && !problem && <b>+1</b>}
    </div>
  );
}

function VisitDart({
  dart,
  index,
  edit,
}: {
  dart?: Strike;
  index: number;
  edit?: (index: number) => void;
}) {
  const { t } = useTranslation();
  const value = dart
    ? dart.point
      ? dart.label
      : t("trainingMiniGolf.miss")
    : String(index + 1);
  const result = !dart
    ? ""
    : !dart.ship
      ? "water"
      : dart.friendly
        ? "friendly"
        : afloat(dart.ship)
          ? "hit"
          : "sunk";
  const body = (
    <>
      {dart?.approximate ? "≈" : ""}
      {value}
      {dart?.ship && (
        <span>{!afloat(dart.ship) ? t("trainingFleetHunter.sunkShort") : "+1"}</span>
      )}
    </>
  );
  return (
    <li data-shot={result}>
      {dart && edit ? (
        <button
          type="button"
          onClick={() => edit(index)}
          aria-label={t("trainingLastOrders.correct", { index: index + 1 }) + " · " + value}
        >
          {body}
        </button>
      ) : (
        <div>{body}</div>
      )}
    </li>
  );
}

export function Instruments({
  session,
  onEdit,
}: {
  session: Session;
  onEdit: (index: number) => void;
}) {
  const { t } = useTranslation();
  const { game, automatic, waiting, problem, missing, bot, effect, canCorrect } = session;
  const p = active(game);
  const latest = lastShot(game);
  const takingOut = waiting && !effect;
  const soloPlay = solo(game);
  const { size, level } = game.options;
  const instruction = takingOut
    ? t("trainingFleetHunter.remove")
    : bot
      ? t("trainingFleetHunter.thinking")
      : turnOver(game)
        ? t("trainingFleetHunter.finishedTurn")
        : automatic
          ? t("trainingFleetHunter.throw", { index: game.darts.length + 1 })
          : t("trainingFleetHunter.manual");
  const status = t(
    takingOut
      ? "trainingFleetHunter.takeout"
      : bot
        ? "trainingDartbot.name"
        : automatic
          ? "scoring.name"
          : "trainingFleetHunter.up",
  );
  const ship = latest?.ship;
  const detail = latest?.approximate
    ? t("trainingFleetHunter.approximate")
    : ship
      ? (soloPlay ? "" : game.players[ship.owner].name + " · ") +
        t("trainingFleetHunter." + shipName[ship.kind])
      : soloPlay
        ? t("trainingFleetHunter.rate", { rate: accuracy(p) })
        : t("trainingFleetHunter.avoid");
  return (
    <aside className="fh-right" aria-label={t("trainingFleetHunter.visit")}>
      <section
        className="fh-turn fh-box"
        style={tint(p)}
        data-wait={takingOut}
        aria-live="polite"
      >
        <h2>{status}</h2>
        <strong title={p.name}>{p.name}</strong>
        <p>
          {missing
            ? t("trainingLastOrders.missing")
            : problem
              ? t("scoring." + problem)
              : instruction}
        </p>
      </section>
      <section className="fh-visit fh-box" style={tint(p)}>
        <h2>{t("trainingFleetHunter.visit")}</h2>
        <ol>
          {Array.from({ length: perTurn }, (_, i) => (
            <VisitDart
              key={i}
              index={i}
              dart={game.darts[i]}
              edit={canCorrect && !bot ? onEdit : undefined}
            />
          ))}
        </ol>
        <p title={detail} data-warn={latest?.friendly || latest?.approximate}>
          {detail}
        </p>
      </section>
      <section className="fh-live fh-box">
        <h2>
          <i aria-hidden />
          {t("trainingFleetHunter.active")}
        </h2>
        <strong>{t("trainingFleetHunter.round", { count: game.round })}</strong>
        <p>
          {t(`trainingFleetHunter.level.${level}`)} ·{" "}
          {t("trainingFleetHunter.ships", { count: size })}
        </p>
        <small>
          {soloPlay
            ? t("trainingLastOrders.dartCount", { count: p.throws })
            : t("trainingFleetHunter.friendly")}
        </small>
      </section>
      <div className="fh-brand">
        <Logo />
      </div>
    </aside>
  );
}

export function Results({
  game,
  won,
  onRestart,
  onMenu,
}: {
  game: Battle;
  won: Captain;
  onRestart: () => void;
  onMenu: () => void;
}) {
  const { t } = useTranslation();
  const soloPlay = solo(game);
  const replay = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    replay.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div className="fh-victory">
      <section className="fh-results fh-box" aria-labelledby="fh-winner" style={tint(won)}>
        <header>
          <p>{t("trainingFleetHunter.secured")}</p>
          <h2 id="fh-winner">
            {t(soloPlay ? "trainingFleetHunter.soloWin" : "trainingLastOrders.winner", {
              player: won.name,
            })}
          </h2>
          <p>
            {soloPlay
              ? t("trainingFleetHunter.soloDetail", { darts: won.throws, rate: accuracy(won) })
              : t("trainingFleetHunter.survivor")}
          </p>
        </header>
        <ol data-many={game.players.length > 4}>
          {standings(game).map((p, i) => (
            <li key={p.id} style={tint(p)}>
              <strong>
                {i + 1}. {p.name}
              </strong>
              <small>
                {t("trainingFleetHunter.points", { count: p.points })} ·{" "}
                {soloPlay
                  ? t("trainingFleetHunter.sunkCount", { count: game.options.size })
                  : t("trainingFleetHunter.ships", { count: p.ships })}
              </small>
            </li>
          ))}
        </ol>
        <div className="fh-flagship" aria-hidden>
          <ShipIcon kind={3} />
        </div>
        <div className="fh-again">
          <button ref={replay} className="fh-restart" type="button" onClick={onRestart}>
            {t("trainingLastOrders.playAgain")}
          </button>
          <button type="button" onClick={onMenu}>
            {t("trainingLastOrders.menu")}
          </button>
        </div>
      </section>
    </div>
  );
}
