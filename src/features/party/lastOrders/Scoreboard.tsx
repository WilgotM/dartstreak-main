import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { UserRound } from "lucide-react";
import { EventBanner } from "./Banners";
import { Caps, DartIcon, Mug, Sign } from "./Artwork";
import useTableMotion from "./useTableMotion";
import {
  glassSize,
  winner,
  turnComplete,
  perfectMin,
  type Pour,
  type LastOrdersGame,
} from "./game";

function hitLabel(dart: Pour, t: TFunction) {
  if (!dart.hit.score) return t("trainingDartbot.miss");
  if (dart.hit.score === 50) return t("dartControls.bull");
  return dart.hit.label;
}

function amountLabel(ml: number, t: TFunction) {
  return t("trainingLastOrders.ml", { ml: ml > 0 ? "+" + ml : ml });
}

export function DartSlots({
  game,
  onSelect,
  selected,
  correctionsOnly = false,
}: {
  selected?: number;
  game: LastOrdersGame;
  onSelect?: (index: number) => void;
  correctionsOnly?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <ol className="lo-slots" aria-live="polite">
      {[0, 1, 2].map((index) => {
        const dart = game.darts[index];
        const action = t(dart ? "trainingLastOrders.correct" : "trainingLastOrders.enter", {
          index: index + 1,
        });
        const label = dart ? hitLabel(dart, t) : "";
        const amount = dart ? amountLabel(dart.added, t) : "";
        const canEdit =
          onSelect &&
          (dart || (!correctionsOnly && index === game.darts.length && !turnComplete(game)));
        return (
          <li key={index} data-filled={!!dart} data-loss={dart?.added < 0}>
            <button
              type="button"
              disabled={!canEdit}
              aria-current={selected === index ? "step" : undefined}
              aria-label={
                canEdit
                  ? [action, label, amount].filter(Boolean).join(", ")
                  : label
                    ? label + " " + amount
                    : t("trainingDartbot.dart", { index: index + 1 })
              }
              title={canEdit ? action : undefined}
              onClick={() => onSelect?.(index)}
            >
              {dart ? (
                <>
                  <b>{label}</b>
                  <span>{amount}</span>
                </>
              ) : (
                <DartIcon />
              )}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

interface ScoreProps {
  game: LastOrdersGame;
  onSelect?: (index: number) => void;
  waiting: boolean;
  reveal: boolean;
  notice?: React.ReactNode;
}

export function Scoreboard({ game, onSelect, waiting, reveal, notice }: ScoreProps) {
  const { t } = useTranslation();
  const { players, current, darts } = game;
  const player = players[current];
  const rack = useTableMotion(game, reveal);
  const following = players[(current + 1) % players.length];
  const last = darts[darts.length - 1];
  const won = winner(game);
  const done = turnComplete(game);
  const finishing = reveal && last?.total >= perfectMin;
  const event = game.event;
  const holder = event?.name === "hotPotato" ? event.holder : null;
  const next = t("trainingLastOrders.next", {
    player: darts.length ? following.name : player.name,
  });
  const remove = t("scoring.takeout");
  const message = waiting
    ? remove
    : done
      ? next
      : t("trainingLastOrders.ready", { player: player.name });
  const detail = waiting
    ? next
    : done
      ? remove
      : t("trainingLastOrders.target", {
          min: perfectMin - player.ml,
          max: glassSize - player.ml,
        });

  return (
    <>
      <header className="lo-hud">
        <h1>
          <Sign />
        </h1>
        <div className="lo-turn">
          <h2>{t("trainingRedZone.status.round", { round: game.round })}</h2>
          <DartSlots game={game} onSelect={onSelect} />
        </div>
        <div className="lo-goal">
          <span>{t("trainingLastOrders.firstTo")}</span>
          <strong>{t("trainingLastOrders.three")}</strong>
          <Caps count={Math.max(...players.map((person) => person.caps))} />
        </div>
      </header>

      {!won && (
        <div className="lo-call" data-small={players.length >= 7}>
          {notice ||
            (event && ((!done && !waiting) || finishing) ? (
              <EventBanner key={event.name} active={event} />
            ) : finishing ? null : (
              <div className="lo-prompt" role="status" key={player.id}>
                <strong>{message}</strong>
                <span>{detail}</span>
              </div>
            ))}
        </div>
      )}

      <ol
        ref={rack}
        className="lo-seats"
        aria-label={t("trainingLastOrders.lineup")}
        data-count={players.length}
        data-stacked={players.length > 4 || players.some((person) => person.name.length > 9)}
        data-perfect={finishing && last.total <= glassSize}
      >
        {players.map((person, i) => {
          const active = won ? person === won : i === current;
          const ml = active && finishing ? last.total : person.ml;
          const description = t("trainingLastOrders.glass", {
            player: person.name,
            ml,
            caps: person.caps,
          });
          return (
            <li
              key={person.id}
              aria-current={active || undefined}
              style={{ "--seat": person.color } as React.CSSProperties}
            >
              <button
                type="button"
                disabled={!active || !onSelect || done}
                onClick={() => onSelect?.(darts.length)}
                aria-label={[
                  description,
                  holder === i ? t("trainingLastOrders.holder", { player: person.name }) : "",
                  active && onSelect && !done && !won ? t("trainingLastOrders.manual") : "",
                ]
                  .filter(Boolean)
                  .join(". ")}
              >
                <span className="lo-plate">
                  <span className="lo-avatar">
                    <UserRound aria-hidden fill="currentColor" />
                  </span>
                  <span
                    className="lo-name"
                    title={person.name}
                    data-long={person.name.length > 7}
                  >
                    {person.name}
                  </span>
                  <Caps count={person.caps} />
                </span>{" "}
                <Mug
                  ml={ml}
                  keg={i === holder}
                  frozen={active && event?.name === "frozenGlass"}
                />
              </button>
              {active && last && reveal && !won && (
                <span
                  className="lo-splash"
                  data-finish={finishing || !!last.stolen || !!last.burst}
                  data-loss={last.added < 0}
                  key={game.seed}
                  aria-hidden="true"
                >
                  {last.added > 0 && !last.stolen && <span className="lo-stream" />}
                  <small>{hitLabel(last, t)}</small>
                  <b>{amountLabel(last.added, t)}</b>
                </span>
              )}
              {last?.stolenFrom === i && reveal && (
                <span className="lo-robbed" key={game.seed} aria-hidden="true">
                  <span className="lo-splash" data-finish="true" data-loss="true">
                    <b>{t("trainingLastOrders.ml", { ml: -last.stolen })}</b>
                  </span>
                  {Array.from({ length: 8 }, (_, j) => (
                    <i key={j} className="lo-drop" />
                  ))}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}
