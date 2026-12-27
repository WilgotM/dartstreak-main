import { useTranslation } from "react-i18next";
import { Minus, Plus, Shuffle, Snowflake } from "lucide-react";
import PartyBoard from "../PartyBoard";
import { Caps, Lettering } from "./Artwork";
import { glassSize, winner, perfectMin, type BarEvent, type LastOrdersGame } from "./game";

function DangerIcon() {
  return (
    <svg viewBox="0 0 100 100" fill="currentColor" aria-hidden="true">
      <path
        fillRule="evenodd"
        d="M50 12 88 78H12Z M46 34h8v23h-8Z M50 62a4.5 4.5 0 1 0 .01 9A4.5 4.5 0 0 0 50 62"
      />
    </svg>
  );
}

export function EventBanner({ active }: { active: BarEvent }) {
  const { name } = active;
  const { t } = useTranslation();
  const danger = [
    "hotPotato",
    "frozenGlass",
    "halfMeasure",
    "leakyTap",
    "angryBartender",
  ].includes(name);
  const twist = ["houseSpecial", "barrelRoll", "backwardsBar", "refill"].includes(name);
  const tone = danger ? "danger" : twist ? "twist" : "bonus";
  const Icon = name === "frozenGlass" ? Snowflake : danger ? Minus : twist ? Shuffle : Plus;
  const event = `trainingLastOrders.events.${name}`;
  return (
    <div className="lo-event" data-tone={tone} data-event={name} role="status">
      {active.name === "angryBartender" && (
        <div className="lo-danger-board" aria-hidden="true">
          <PartyBoard danger={active.sectors} />
        </div>
      )}
      <div className="lo-event-symbol">
        <span>
          {name === "angryBartender" ? (
            <DangerIcon />
          ) : (
            <Icon
              aria-hidden
              strokeLinecap="butt"
              strokeWidth={name === "frozenGlass" || twist ? 2 : 3.2}
            />
          )}
        </span>
        <b>{t("trainingLastOrders." + tone)}</b>
      </div>
      <div className="lo-event-text">
        <Lettering text={t(event + ".name")} />
        <h2>
          {t(event + ".call")}
          {active.name === "angryBartender" &&
            active.sectors.map((number) => <span key={number}>{number}</span>)}
        </h2>
        {name !== "kegExplosion" && <p>{t(event + ".short")}</p>}
      </div>
      {active.name !== "kegExplosion" && (
        <div className="lo-clock">
          <strong>
            {active.name === "hotPotato"
              ? t("trainingLastOrders.unknownDarts")
              : t("trainingLastOrders.dartCount", { count: active.remaining })}
          </strong>
          <span>{t("trainingLastOrders.remaining")}</span>
        </div>
      )}
    </div>
  );
}

export function ResultBanner({
  game,
  onRestart,
}: {
  game: LastOrdersGame;
  onRestart: () => void;
}) {
  const { t } = useTranslation();
  const won = winner(game);
  const dart = game.darts.at(-1);
  const player = (won ?? game.players[game.current]).name;
  let headline: string, detail: string;
  if (won) {
    headline = t("trainingLastOrders.winner", { player });
    detail = t("trainingLastOrders.winDetail", { round: game.round });
  } else if (game.event?.name === "kegExplosion") {
    headline = t("trainingLastOrders.events.kegExplosion.name");
    detail = t("trainingLastOrders.events.kegExplosion.call");
  } else if (!dart) return null;
  else if (dart.total > glassSize) {
    headline = t("trainingLastOrders.overflow");
    detail = t("trainingLastOrders.spillDetail");
  } else if (dart.total >= perfectMin) {
    headline = t("trainingLastOrders.perfect");
    detail = t("trainingLastOrders.perfectDetail", { ml: dart.total, player });
  } else if (dart.burst) {
    headline = t("trainingLastOrders.burst");
    detail = t("trainingLastOrders.burstDetail", {
      player: dart.burst.player,
      ml: dart.burst.lost,
    });
  } else if (dart.stolenFrom !== undefined) {
    headline = t(
      dart.hit.score === 50
        ? "trainingLastOrders.steal"
        : "trainingLastOrders.events.pickpocket.name",
    );
    detail = t("trainingLastOrders.stolen", {
      ml: dart.stolen,
      player: game.players[dart.stolenFrom].name,
    });
  } else return null;

  return (
    <div
      className="lo-result"
      role="status"
      data-win={!!won}
      data-long={!!won && player.length > 14}
      data-perfect={!!won || (dart?.total >= perfectMin && dart?.total <= glassSize)}
      data-explosion={game.event?.name === "kegExplosion"}
    >
      <div className="lo-burst" aria-hidden="true">
        {Array.from({ length: 22 }, (_, i) => (
          <i key={i} style={{ "--i": i } as React.CSSProperties} />
        ))}
      </div>
      {won && <Caps count={won.caps} />}
      <h2>
        <Lettering text={headline} />
      </h2>
      <p>{detail}</p>
      {won && (
        <button className="lo-primary" type="button" autoFocus onClick={onRestart}>
          {t("trainingLastOrders.playAgain")}
        </button>
      )}
    </div>
  );
}
