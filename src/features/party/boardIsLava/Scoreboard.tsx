import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import { Bot, PencilLine } from "lucide-react";
import {
  currentPlayer,
  dartLabel,
  levels,
  standings,
  takeout,
  type Game,
  type Hit,
} from "./game";

function Avatar({ player }: { player: Game["players"][number] }) {
  return (
    <span
      aria-hidden
      className="lava-avatar"
      style={{ "--seat": player.color } as CSSProperties}
    >
      {player.botLevelId ? (
        <Bot />
      ) : (
        <svg viewBox="0 0 64 64" fill="none">
          <path
            fill="#131017"
            d="m3 39 3-14 3-5-1-8 13 3 9-9 10 5 4 6 14-4-3 12 6 11-2 17-11 7H17L6 52Z"
          />
          <path fill="#55444a" d="m8 31 6-10 12-1 5-10 7 4 4 7 11 4 4 9-27 3Z" />
          <path fill="#8e6e60" d="m14 21 14 2 3-13-7 7-5-2ZM44 23l10-6-2 10Z" />
          <path fill="#302732" d="m8 39 9 2 10 11-9 6-9-8Zm48 1-8 1-10 11 10 6 8-8Z" />
          <path
            fill="var(--seat)"
            d="m6 29 24-3 28 3 2 8-30-4-26 4Zm6 21 20 3 21-4-3 9-16 5-16-3Z"
          />
          <path fill="#ffc599" d="m11 30 19-4 19 3-20-1Z" />
          <path fill="#ff5114" d="m14 37 15 5-5 5-7-3Zm37 0-14 5 4 5 7-3Z" />
          <path fill="#ffea6e" d="m17 39 10 4-5 1-4-1Zm31 0-9 4 4 1 4-1Z" />
        </svg>
      )}
    </span>
  );
}

function Lives({ player, game }: { player: Game["players"][number]; game: Game }) {
  const { t } = useTranslation();
  return (
    <span
      className="lava-lives"
      role="img"
      aria-label={t("trainingBoardIsLava.lives", { count: player.lives })}
    >
      {Array.from({ length: levels[game.level] }, (_, i) => (
        <img
          key={i}
          alt=""
          draggable={false}
          src="/board-is-lava/heart.webp"
          data-empty={i >= player.lives}
        />
      ))}
    </span>
  );
}

export function Turn({
  game,
  automatic,
  practice,
  waiting,
}: {
  game: Game;
  automatic: boolean;
  practice: boolean;
  waiting: boolean;
}) {
  const { t } = useTranslation();
  const player = currentPlayer(game);
  function instruction() {
    if (!player.lives) return t("trainingBoardIsLava.out");
    if (player.botLevelId) return t("trainingDartbot.throwing");
    if (waiting) {
      if (!game.darts.length) return t("scoring.takeout");
      return t("trainingBoardIsLava.visit", {
        count: game.darts.reduce((points, dart) => points + dart.points, 0),
      });
    }
    if (game.round >= 7) return t("trainingBoardIsLava.bullOnly");
    if (automatic) return t("trainingBoardIsLava.avoid");
    return t(practice ? "trainingBoardIsLava.practiceHint" : "trainingBoardIsLava.manualHint");
  }
  return (
    <header
      className="lava-turn"
      key={player.id}
      aria-live="polite"
      aria-atomic="true"
      style={{ "--seat": player.color } as CSSProperties}
    >
      <div>
        <Avatar player={player} />
        <strong>{player.name}</strong>
      </div>
      <p>{instruction()}</p>
      <span>
        {t("trainingBoardIsLava.round", { round: game.round })}
        {automatic
          ? " · " + t("scoring.name")
          : practice && " · " + t("trainingBoardIsLava.test")}
      </span>
    </header>
  );
}

export function Scores({ game, onShow }: { game: Game; onShow: () => void }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLOListElement>(null);
  const { current } = game;
  useLayoutEffect(() => {
    const list = ref.current;
    const active = list.children[current] as HTMLElement;
    if (!active) return;
    const reveal = () => {
      list.scrollTop = active.offsetTop - (list.clientHeight - active.offsetHeight) / 2;
      list.scrollLeft = active.offsetLeft - (list.clientWidth - active.offsetWidth) / 2;
    };
    reveal();
    // Rotation swaps the vertical score list for a horizontal strip.
    if (!window.ResizeObserver) return;
    const observer = new ResizeObserver(reveal);
    observer.observe(list);
    observer.observe(active);
    return () => observer.disconnect();
  }, [current]);
  return (
    <ol className="lava-scores" ref={ref} aria-label={t("trainingBoardIsLava.standings")}>
      {game.players.map((p, i) => (
        <li
          key={p.id}
          aria-current={i === game.current}
          data-out={!p.lives}
          style={{ "--seat": p.color } as CSSProperties}
        >
          <button type="button" onClick={onShow} title={t("trainingBoardIsLava.standings")}>
            <Avatar player={p} />
            <span className="lava-player-name">{p.name}</span>
            <Lives player={p} game={game} />
            <strong className="lava-score">{p.score}</strong>
          </button>
        </li>
      ))}
    </ol>
  );
}

export function Slots({
  game,
  manual,
  canEdit,
  enter,
  edit,
}: {
  game: Game;
  manual: boolean;
  canEdit: boolean;
  enter: () => void;
  edit: (index?: number) => void;
}) {
  const { t } = useTranslation();
  const bot = currentPlayer(game).botLevelId;
  return (
    <div className="lava-slots">
      <button
        type="button"
        className="lava-icon"
        disabled={!canEdit}
        title={t("trainingLastOrders.correctDart")}
        aria-label={t("trainingLastOrders.correctDart")}
        onClick={() => edit()}
      >
        <PencilLine aria-hidden />
      </button>
      <div>
        {[0, 1, 2].map((i) => {
          const hit = game.darts[i];
          const label = hit ? dartLabel(hit, t("trainingDartbot.miss")) : "";
          return (
            <button
              type="button"
              key={i}
              disabled={hit ? !!bot || !canEdit : !manual || i !== game.darts.length}
              onClick={() => (hit ? edit(i) : enter())}
              aria-label={
                hit
                  ? t("trainingBoardIsLava.hit", { index: i + 1, hit: label })
                  : t("trainingLastOrders.enter", { index: i + 1 })
              }
              data-hit={!!hit}
              data-lost={hit?.points === 0}
            >
              {hit ? (
                <>
                  <b>{label}</b>
                  <span>
                    {hit.points ? "+" + hit.points : "−1"}
                    {!hit.points && <img src="/board-is-lava/heart.webp" alt="" />}
                  </span>
                </>
              ) : (
                <svg viewBox="0 0 32 40" fill="currentColor" aria-hidden>
                  <path d="M1 39 7 27l2 1zM6 28l9-13 4 3-9 12zm10-13 6-8 2 1-6 9zM22 8l1-6L28 0l1 5 3 2-1 5-7-1z" />
                </svg>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Handoff({ game }: { game: Game }) {
  const { t } = useTranslation();
  const next = takeout(game);
  return (
    <div className="lava-handoff" role="status">
      <div>
        <strong>{t("trainingMiniGolf.takeout")}</strong>
        <p>
          {next.complete
            ? t("trainingBoardIsLava.result")
            : next.current !== game.current || !game.darts.length
              ? t("trainingLastOrders.next", { player: currentPlayer(next).name })
              : t("trainingBoardIsLava.round", { round: next.round })}
        </p>
      </div>
    </div>
  );
}

export function Feedback({ hit, done }: { hit: Hit; done: boolean }) {
  const { t } = useTranslation();
  if (!hit.points)
    return (
      <div className="lava-loss" role="status" data-long={done}>
        <div aria-hidden className="lava-break">
          <i />
          <i />
        </div>
        <strong>
          {t(hit.sector ? "trainingBoardIsLava.hitLava" : "trainingDartbot.miss")}
        </strong>
        <span>{t("trainingBoardIsLava.lost")}</span>
      </div>
    );
  const bonuses = [{ type: "safe", points: 5 }];
  if (hit.near) bonuses.push({ type: "near", points: 5 * hit.near });
  if (hit.hatTrick) bonuses.push({ type: "same", points: 5 });
  if (hit.bonus) {
    const type = hit.sector === 25 ? "bull" : hit.multiplier === 3 ? "triple" : "double";
    bonuses.push({ type, points: hit.bonus });
  }
  const main = bonuses.pop();
  return (
    <div
      className="lava-feedback"
      data-long={done}
      role="status"
      style={{ "--hit": hit.y } as CSSProperties}
    >
      <strong data-type={main.type}>
        {t("trainingBoardIsLava." + main.type)} +{main.points}
      </strong>
      <div>
        {bonuses.map(({ type, points }) => (
          <span key={type}>
            {t("trainingBoardIsLava." + type)}{" "}
            {type === "near" && hit.near > 1 ? hit.near + " × 5" : "+" + points}
          </span>
        ))}
      </div>
    </div>
  );
}

export function Standings({ game }: { game: Game }) {
  const { t } = useTranslation();
  return (
    <table className="lava-ranks" aria-label={t("trainingBoardIsLava.standings")}>
      <thead>
        <tr>
          <th>{t("trainingBoardIsLava.standings")}</th>
          <th>{t("trainingBoardIsLava.darts")}</th>
          <th>{t("trainingBoardIsLava.bulls")}</th>
          <th>{t("trainingBoardIsLava.total")}</th>
        </tr>
      </thead>
      <tbody>
        {standings(game).map(({ player, rank }) => (
          <tr key={player.id} data-leader={rank === 1}>
            <th scope="row">
              <div>
                <i style={{ backgroundColor: player.color }} />
                {player.name}
              </div>
            </th>
            <td>{player.thrown}</td>
            <td>{player.bulls}</td>
            <td>{player.score}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
