import Course from "@/features/party/golf/Course";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { isTV } from "@/tv";
import PartyPage from "@/features/party/PartyPage";
import PartySetup from "@/features/party/PartySetup";
import BullDecider from "@/features/party/BullDecider";
import usePartyPlayers, {
  type PartyPlayer,
} from "@/features/party/usePartyPlayers";
import { useTVBack } from "@/features/party/useTVBack";
import { useBoard, useBoardState } from "@/features/scoring/useBoard";
import { getDartbotLevel, simulateDartbotThrow } from "@/lib/trainingDartbot";
import {
  DARTBOT_THROW_INTERVAL_MS,
  DARTBOT_TURN_PAUSE_MS,
} from "@/lib/dartbotTiming";
import {
  beds,
  best,
  finishTurn,
  start,
  stroke,
  total,
  type Stroke,
  type Round,
} from "@/features/party/golf/game";
import "@/features/party/golf/style.css";

const game = "trainingGolf";
const courses = ["full", "front", "back"] as const;

function relative(card: Stroke[]) {
  const n = total(card) - 4 * card.length;
  return n > 0 ? "+" + n : String(n);
}
export default function TrainingGolf() {
  const { t } = useTranslation();
  const setup = usePartyPlayers(game);
  const navigate = useNavigate();
  const [course, setCourse] = useState<(typeof courses)[number]>("full");
  const [players, setPlayers] = useState<PartyPlayer[]>([]);
  const [round, setRound] = useState<Round>();
  const [darts, setDarts] = useState<Stroke[]>([]);
  const board = useBoardState();
  const finished = round?.winner !== undefined;
  const playing = round && !finished && !round.playoff;
  const stage = !players.length
    ? "setup"
    : !round || round.playoff
      ? "bull"
      : "match";
  const current = round?.order[round.turn];
  const player = players[current];
  const bot = player?.botLevelId;
  const score = darts.length ? best(darts) : undefined;
  const complete = darts.length === 3;
  const first = course === "back" ? 10 : 1;
  const end = course === "front" ? 9 : 18;
  function begin(order: PartyPlayer[]) {
    setPlayers(order);
    setDarts([]);
    setRound(start(order.length, first, end));
  }
  function replay() {
    setDarts([]);
    setRound(undefined);
    if (setup.players.length === 1) begin(setup.players);
    else setPlayers(setup.players);
  }
  function reset() {
    setPlayers([]);
    setRound(undefined);
    setDarts([]);
  }
  useTVBack(stage === "setup" ? () => navigate("/training") : null);
  function advance() {
    if (!playing || !complete) return;
    setRound(finishTurn(round, darts));
    setDarts([]);
  }
  const { automatic, ready } = useBoard({
    active: !!playing,
    enabled: !!playing && !bot && !complete,
    onDart: (dart) =>
      setDarts([...darts, stroke(round.hole, dart, dart.point?.distance)]),
    onClear: () => {
      if (!bot) advance();
    },
  });
  useEffect(() => {
    if (!playing || !bot) return;
    const timer = setTimeout(
      () => {
        if (complete) {
          setRound(finishTurn(round, darts));
          setDarts([]);
          return;
        }
        const hit = simulateDartbotThrow(getDartbotLevel(bot), {
          kind: "T",
          value: round.hole,
        });
        setDarts([
          ...darts,
          stroke(
            round.hole,
            {
              segment: hit.segment,
              multiplier:
                hit.score === round.hole * 3 ? 3 : hit.isDouble ? 2 : 1,
            },
            hit.distance,
          ),
        ]);
      },
      complete ? DARTBOT_TURN_PAUSE_MS : DARTBOT_THROW_INTERVAL_MS,
    );
    return () => clearTimeout(timer);
  }, [bot, complete, darts, playing, round]);
  const length = end - first + 1;
  const ranking = players
    .map((p, i) => ({ ...p, i, card: round?.cards[i] ?? [] }))
    .sort(
      (a, b) =>
        Number(b.i === round?.winner) - Number(a.i === round?.winner) ||
        b.card.length - a.card.length ||
        total(a.card) - total(b.card),
    );
  return (
    <PartyPage
      game={game}
      stage={stage}
      finished={finished}
      onBack={reset}
      matchInfo={
        playing && (
          <div className="golf-info">
            <strong>
              {round.hole > 18
                ? t("trainingGolf.extra")
                : t("trainingGolf.hole")}{" "}
              {round.hole} {round.hole <= 18 && <span>/ {end}</span>} ·{" "}
              {t("trainingGolf.result.4")} 4
            </strong>
            {automatic && ready && <span>● {t("trainingGolf.board")}</span>}
          </div>
        )
      }
      rules={<p>{t("trainingGolf.rules.text")}</p>}
    >
      {stage === "setup" ? (
        <PartySetup
          setup={setup}
          illustration={<Course hole={first} />}
          onStart={() => {
            setup.remember();
            replay();
          }}
        >
          <div className="party-field">
            <h2>{t("trainingGolf.course")}</h2>
            <div className="golf-options">
              {courses.map((c) => (
                <button
                  type="button"
                  className="ghost-pill"
                  key={c}
                  aria-pressed={course === c}
                  onClick={() => setCourse(c)}
                >
                  {t("trainingGolf." + c)}
                </button>
              ))}
            </div>
          </div>
        </PartySetup>
      ) : stage === "bull" ? (
        <BullDecider
          game={game}
          playoff={round?.playoff}
          players={round ? round.order.map((i) => players[i]) : players}
          onStart={(order) =>
            round
              ? setRound({
                  ...round,
                  playoff: false,
                  winner: players.indexOf(order[0]),
                })
              : begin(order)
          }
        />
      ) : finished ? (
        <section className="golf-results">
          <h2 className="page-title">
            {players.length === 1
              ? t("trainingGolf.done")
              : t("trainingGolf.won", { player: players[round.winner].name })}
          </h2>
          <div>
            {ranking.map((p) => (
              <div key={p.id} className="golf-row">
                <strong>{p.name}</strong>
                <span>
                  {t("trainingGolf.strokes")} {total(p.card.slice(0, length))}{" "}
                  {p.card.length > length && (
                    <small>
                      {" "}
                      · {t("trainingGolf.extra")}{" "}
                      {p.card.slice(length).join(" / ")}
                    </small>
                  )}
                </span>
                <b>{relative(p.card.slice(0, length))}</b>
              </div>
            ))}
          </div>
          <div className="golf-options">
            <button
              className="pill"
              autoFocus={isTV}
              data-tv-autofocus
              onClick={replay}
            >
              {t("trainingGolf.again")}
            </button>
            <Link className="ghost-pill" to="/training">
              {t("trainingGolf.hub")}
            </Link>
          </div>
        </section>
      ) : (
        <section className="golf-play">
          <div className="golf-main">
            <div className="golf-status" aria-live="polite">
              <h2>{player.name}</h2>
              <span>{t("trainingGolf.aim")}</span>
              <strong>{round.hole}</strong>
              <div className="golf-darts">
                {[0, 1, 2].map((i) => (
                  <b
                    key={i}
                    className={
                      darts[i] === score && score !== 7 ? "golf-best" : ""
                    }
                  >
                    {!darts[i]
                      ? "—"
                      : darts[i] === 7
                        ? "×"
                        : ["", "T", "D", "s", "S"][darts[i]] + round.hole}
                  </b>
                ))}
              </div>
              <div className="golf-outcome" key={score}>
                {score && (
                  <>
                    {complete && darts.every((d) => d === 4)
                      ? t("trainingGolf.bonus")
                      : t("trainingGolf.result." + score)}{" "}
                    · {score}
                  </>
                )}
              </div>
              <small>
                {complete && automatic && !bot
                  ? t("scoring.takeout")
                  : bot
                    ? t("trainingDartbot.throwing")
                    : board.unread
                      ? t("scoring.takeout")
                      : ""}
              </small>
            </div>
            <Course
              key={current + "-" + round.hole}
              hole={round.hole}
              score={score}
              miss={darts[darts.length - 1] === 7 ? darts.length : 0}
            />
          </div>
          <div
            className="golf-scores"
            style={{
              gridTemplateColumns:
                "repeat(" +
                Math.min(
                  players.length,
                  players.length > 3 ? Math.ceil(players.length / 2) : 3,
                ) +
                ", minmax(0,1fr))",
            }}
          >
            {players.map((p, i) => (
              <div className="golf-row" key={p.id} aria-current={i === current}>
                <strong>{p.name}</strong>
                <b>
                  {relative(round.cards[i].slice(0, length))}
                  {round.hole > 18 && round.order.includes(i) && (
                    <small>
                      {" "}
                      · {round.cards[i][length + round.hole - 19] ?? "—"}
                    </small>
                  )}
                </b>
              </div>
            ))}
          </div>
          {!automatic && !isTV && !bot && (
            <div className="golf-controls">
              {!complete ? (
                beds.map((n) => (
                  <button
                    key={n}
                    className="ghost-pill"
                    onClick={() => setDarts([...darts, n])}
                  >
                    {t("trainingGolf.bed." + n)}
                  </button>
                ))
              ) : (
                <button className="pill" onClick={advance}>
                  {t("trainingGolf.next")}
                </button>
              )}
              <button
                className="ghost-pill"
                disabled={!darts.length}
                onClick={() => setDarts(darts.slice(0, -1))}
              >
                {t("trainingRedZone.actions.undo")}
              </button>
            </div>
          )}
        </section>
      )}
    </PartyPage>
  );
}
