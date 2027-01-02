import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import {
  ChevronLeft,
  CircleHelp,
  Maximize,
  Minimize,
  Play,
  Trophy,
  RotateCcw,
} from "lucide-react";
import { AppLayout } from "@/components/AppLayout";
import { Logo } from "@/components/Logo";
import useGameFullscreen from "@/hooks/useGameFullscreen";
import { isTV } from "@/tv";
import { BoardControls } from "@/features/scoring/BoardControls";
import {
  setManualOverride,
  useBoardState,
  useBoard,
} from "@/features/scoring/useBoard";
import usePartyPlayers, {
  type PartyPlayer,
} from "@/features/party/usePartyPlayers";
import PartyRoster from "@/features/party/PartyRoster";
import { useTVBack } from "@/features/party/useTVBack";
import { MatchMenu, MatchTools } from "@/features/party/MatchMenu";
import PartyPanel from "@/features/party/PartyPanel";
import { BoardFallback } from "@/features/scoring/BoardFallback";

import { getDartbotLevel, simulateDartbotThrow } from "@/lib/trainingDartbot";
import {
  DARTBOT_THROW_INTERVAL_MS,
  DARTBOT_TURN_PAUSE_MS,
} from "@/lib/dartbotTiming";
import {
  advance,
  place,
  start as createGame,
  type Game,
  type Hit,
} from "@/features/party/stackAttack/game";
import type { View } from "@/features/party/stackAttack/scene";
import "@/features/party/curling/curling.css";
import "@/features/party/stackAttack/style.css";

const colours = [
  "#ff685b",
  "#ffbf29",
  "#48d9c2",
  "#559aff",
  "#b790ff",
  "#ff8ac6",
  "#ff9652",
  "#8bdd55",
];

// Keep left/right inside the active row. The back button is much closer
// to the options below it than to the other tools across the TV header.
function moveInMenu(event: KeyboardEvent<HTMLDivElement>) {
  if (!isTV || event.defaultPrevented || !(event.target instanceof HTMLElement))
    return;
  const row = event.target.closest(".curl-bar, [role=group]");
  if (!row) return;
  const delta =
    event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
  if (!delta) return;
  event.preventDefault();
  const buttons = Array.from(
    row.querySelectorAll<HTMLElement>("button:enabled, a[href]"),
  );
  buttons[buttons.indexOf(event.target) + delta]?.focus({
    preventScroll: true,
  });
}

function Connection({ onOpen }: { onOpen: () => void }) {
  const { t } = useTranslation();
  const board = useBoardState();
  if (board.mode !== "board") return null;
  return (
    <button type="button" className="curl-connection" onClick={onOpen}>
      <i data-live={board.status === "ready"} />
      {t("scoring.name")}
      <span>{t("scoring." + board.status)}</span>
    </button>
  );
}

function Practice({ onStart }: { onStart: () => void }) {
  const { t } = useTranslation();
  const board = useBoardState();
  return (
    board.mode === "board" && (
      <button className="curl-practice" type="button" onClick={onStart}>
        {t("trainingLastOrders.setup.demo")}
      </button>
    )
  );
}

export default function TrainingStackAttack() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const setup = usePartyPlayers("trainingStackAttack");
  const [length, setLength] = useState(3);
  const [game, set] = useState<Game | null>(null);
  const [dialog, setDialog] = useState<
    "rules" | "lobby" | "exit" | "board" | null
  >(null);
  const [graphicsError, setGraphicsError] = useState(false);
  const [menu, toggleMenu] = useState(false);
  const [replay, seek] = useState<number | null>(null);
  const manualMode = useRef(false);
  const root = useRef(document.documentElement);
  const owned = useRef(false);
  const { fullscreen, toggleFullscreen } = useGameFullscreen(root);
  const toggle = () => {
    owned.current = !fullscreen;
    void toggleFullscreen();
  };
  const close = () => setDialog(null);
  const leave = () => navigate("/training", { replace: true });
  const help = () => setDialog("rules");
  const start = (practice = false) => {
    if (setup.error) return;
    manualMode.current = practice;
    setManualOverride(practice);
    setup.remember();
    close();
    set(createGame(setup.players.length, length));
    seek(null);
  };
  const quit = () => {
    setGraphicsError(false);
    toggleMenu(false);
    setManualOverride(false);
    close();
    seek(null);
    set(null);
  };
  useTVBack(
    dialog
      ? null
      : !game
        ? leave
        : replay !== null
          ? () => seek(null)
          : game.finished
            ? quit
            : null,
  );
  useEffect(
    () => () => {
      setManualOverride(false);
      if (
        owned.current &&
        document.fullscreenElement === document.documentElement
      )
        void document.exitFullscreen().catch(() => {});
    },
    [],
  );

  const fullLabel = t(
    fullscreen
      ? "trainingTicTacToe.actions.exitFullscreen"
      : "trainingTicTacToe.actions.enterFullscreen",
  );
  const helpLabel = t("trainingStackAttack.rules.title");

  return (
    <AppLayout hideNav>
      <div
        className="curl stack"
        data-stage={game ? "match" : "menu"}
        data-tv-playing={!!game && !game.finished && !graphicsError}
      >
        {game ? (
          <>
            <Match
              game={game}
              players={setup.players}
              set={set}
              restart={() => start(manualMode.current)}
              index={replay}
              seek={seek}
              paused={menu || !!dialog || graphicsError}
              onErrorChange={setGraphicsError}
            />
            <header className="stack-bar">
              {!game.finished ? (
                <MatchMenu
                  onOpenChange={toggleMenu}
                  disabled={!!dialog}
                  onExit={() => setDialog("exit")}
                >
                  <MatchTools
                    help={helpLabel}
                    onHelp={help}
                    fullscreen={fullscreen}
                    onFullscreen={toggle}
                  />
                </MatchMenu>
              ) : (
                <button
                  className="curl-icon"
                  aria-label={t("common.back")}
                  onClick={() => (replay !== null ? seek(null) : quit())}
                >
                  <ChevronLeft />
                </button>
              )}
              <BoardFallback />
            </header>
          </>
        ) : (
          <div className="curl-menu" onKeyDown={moveInMenu}>
            <header className="curl-bar">
              <Link
                to="/training"
                className="curl-icon"
                aria-label={t("titan.games")}
                title={t("titan.games")}
              >
                <ChevronLeft aria-hidden />
              </Link>
              <Logo />
              <nav aria-label={t("trainingLastOrders.gameTools")}>
                <Connection onOpen={() => setDialog("board")} />
                <button
                  type="button"
                  className="curl-icon"
                  title={helpLabel}
                  aria-label={helpLabel}
                  onClick={help}
                >
                  <CircleHelp aria-hidden />
                </button>
                {!isTV && document.fullscreenEnabled && (
                  <button
                    type="button"
                    className="curl-icon"
                    title={fullLabel}
                    aria-label={fullLabel}
                    onClick={toggle}
                  >
                    {fullscreen ? (
                      <Minimize aria-hidden />
                    ) : (
                      <Maximize aria-hidden />
                    )}
                  </button>
                )}
              </nav>
            </header>
            <img
              className="stack-builder"
              src="/stack-attack/builder.webp"
              alt=""
              draggable={false}
            />
            <section className="curl-setup">
              <h1>
                <img
                  src="/stack-attack/logo.webp"
                  alt={t("trainingStackAttack.title")}
                  draggable={false}
                />
              </h1>
              <div className="curl-options">
                <h2>{t("trainingStackAttack.rounds")}</h2>
                <div role="group" aria-label={t("trainingStackAttack.rounds")}>
                  {[1, 3, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={length === n}
                      onClick={() => setLength(n)}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <p>{t("trainingStackAttack.summary")}</p>
                <button
                  className="pill curl-go"
                  type="button"
                  data-tv-autofocus
                  onClick={() =>
                    setup.configured ? start() : setDialog("lobby")
                  }
                >
                  <Play size={22} fill="currentColor" aria-hidden />
                  {t("trainingStackAttack.setup.launch")}
                </button>
                {!isTV && setup.configured && (
                  <Practice onStart={() => start(true)} />
                )}
              </div>
            </section>
          </div>
        )}
        {dialog === "rules" && (
          <PartyPanel
            prefix="curl"
            fallbackFocus=".stack .curl-go, .stack .match-menu-trigger"
            title={helpLabel}
            onClose={close}
          >
            {["a", "b", "c"].map((k) => (
              <p key={k}>{t("trainingStackAttack.rules." + k)}</p>
            ))}
            <button className="pill" data-tv-autofocus onClick={close}>
              {t("common.close")}
            </button>
          </PartyPanel>
        )}
        {dialog === "exit" && (
          <PartyPanel
            prefix="curl"
            fallbackFocus=".stack .match-menu-trigger"
            title={t("trainingLastOrders.confirmMenu")}
            onClose={close}
          >
            <button data-tv-autofocus className="pill" onClick={close}>
              {t("common.cancel")}
            </button>
            <button className="ghost-pill" onClick={quit}>
              {t("trainingLastOrders.endGame")}
            </button>
          </PartyPanel>
        )}
        {dialog === "board" && <BoardControls onClose={close} />}
        {dialog === "lobby" && (
          <PartyPanel
            prefix="curl"
            fallbackFocus=".stack .curl-go"
            title={t("trainingLastOrders.roster")}
            onClose={close}
          >
            <PartyRoster
              prefix="curl"
              colours={colours}
              setup={setup}
              onStart={start}
              onFullscreen={
                !isTV && document.fullscreenEnabled && !fullscreen
                  ? toggle
                  : undefined
              }
            />
          </PartyPanel>
        )}
      </div>
    </AppLayout>
  );
}
function City({
  player,
  move,
  height,
  idle,
  onErrorChange,
}: View & { onErrorChange: (failed: boolean) => void }) {
  const { t } = useTranslation();
  const host = useRef<HTMLDivElement>(null);
  const view = useRef({ player, move, height, idle });
  useLayoutEffect(() => {
    view.current = { player, move, height, idle };
  }, [player, move, height, idle]);
  const [status, setStatus] = useState("loading");
  const retryButton = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    onErrorChange(status === "error");
    if (
      isTV &&
      status === "error" &&
      !document.querySelector("dialog[open],[role=dialog]")
    )
      retryButton.current?.focus({ preventScroll: true });
  }, [status, onErrorChange]);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let alive = true,
      stop: () => void;
    const fail = () => {
      if (alive) setStatus("error");
    };
    import("@/features/party/stackAttack/scene")
      .then(({ mount }) => {
        if (alive)
          stop = mount(
            host.current,
            () => view.current,
            () => setStatus("ready"),
            fail,
          );
      })
      .catch(fail);
    return () => {
      alive = false;
      stop?.();
    };
  }, [attempt]);
  return (
    <>
      <div className="stack-city" ref={host} aria-hidden />
      {status !== "ready" && (
        <div className="stack-load">
          {status === "error" ? (
            <button
              className="pill"
              ref={retryButton}
              data-tv-autofocus
              onClick={() => {
                setStatus("loading");
                retry(attempt + 1);
              }}
            >
              {t("trainingStackAttack.retry")}
            </button>
          ) : (
            t("trainingStackAttack.loading")
          )}
        </div>
      )}
    </>
  );
}

function Match({
  game: g,
  players,
  set,
  restart,
  index,
  seek,
  paused,
  onErrorChange,
}: {
  game: Game;
  players: PartyPlayer[];
  set: (g: Game) => void;
  restart: () => void;
  index: number | null;
  seek: (n: number | null) => void;
  paused: boolean;
  onErrorChange: (failed: boolean) => void;
}) {
  const { t } = useTranslation();

  const replay = g.finished && index !== null;
  const result = g.finished && !replay;
  const turn = g.visit % players.length,
    round = Math.floor(g.visit / players.length);
  const target = g.targets[round],
    bot = players[turn].botLevelId;
  const best = Math.max(...g.heights);
  const leaders = players.filter((_, i) => g.heights[i] === best);
  const player = g.finished ? players.indexOf(leaders[0]) : turn;
  const history = g.moves.filter((m) => m.player === player);
  const move = replay
    ? history[index]
    : g.finished || g.darts
      ? history.at(-1)
      : undefined;
  const height = move?.height ?? g.heights[player];
  const end = g.darts === 3;
  const { automatic } = useBoard({
    enabled: !bot && !g.finished && !end,
    onDart: (hit) => set(place(g, hit)),
    onClear: () => {
      if (!bot) set(advance(g));
    },
  });
  useEffect(() => {
    if (!bot || g.finished || paused) return;
    const id = setTimeout(
      () =>
        set(
          end
            ? advance(g)
            : place(
                g,
                simulateDartbotThrow(getDartbotLevel(bot), {
                  kind: "T",
                  value: target,
                }),
              ),
        ),
      end ? DARTBOT_TURN_PAUSE_MS : DARTBOT_THROW_INTERVAL_MS,
    );
    return () => clearTimeout(id);
  }, [bot, g, end, target, set, paused]);
  useEffect(() => {
    if (!replay) return;
    const id = setTimeout(
      () => seek(index + 1 < history.length ? index + 1 : null),
      1250,
    );
    return () => clearTimeout(id);
  }, [replay, index, history.length, seek]);
  const action = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (g.finished) action.current?.focus({ preventScroll: true });
  }, [result, g.finished]);
  const manual = (hit: Hit) => set(place(g, hit));
  useEffect(() => {
    if (!automatic && !bot && end && !g.finished && !paused) {
      const id = setTimeout(() => set(advance(g)), 1250);
      return () => clearTimeout(id);
    }
  }, [automatic, bot, end, g, set, paused]);
  const delta = move ? move.height - move.before : 0;
  return (
    <section className="stack-play" data-result={result}>
      <City
        onErrorChange={onErrorChange}
        player={player}
        height={height}
        move={move}
        idle={result}
      />
      <div className="stack-hud">
        <div className="stack-info">
          <img
            src="/stack-attack/foreman.webp"
            className="stack-foreman"
            alt=""
          />
          <small>
            {result && <Trophy aria-hidden />}
            {g.finished
              ? players.length === 1
                ? t("trainingStackAttack.done")
                : leaders.length > 1
                  ? t("party.draw")
                  : t("trainingStackAttack.won")
              : t("trainingRedZone.status.round", { round: round + 1 }) +
                " / " +
                g.targets.length}
          </small>
          <h2>{players[player].name}</h2>
          <strong>{height}</strong> {t("trainingStackAttack.floors")}
          {!g.finished && (
            <div className="stack-bonus">
              {t("trainingStackAttack.bonus")} <b>{target}</b> +2
            </div>
          )}
        </div>
        <ol className="stack-list">
          {players.map((p, i) => (
            <li
              data-current={g.finished ? leaders.includes(p) : i === player}
              key={p.id}
            >
              <i style={{ background: colours[i] }} />
              <span>{p.name}</span>
              <b>{replay && i === player ? height : g.heights[i]}</b>
            </li>
          ))}
        </ol>
      </div>
      <div className="stack-bottom">
        {result ? (
          <>
            <button
              ref={action}
              data-tv-autofocus
              className="pill"
              onClick={restart}
            >
              <RotateCcw aria-hidden />
              {t("trainingStackAttack.again")}
            </button>
            <button className="ghost-pill" onClick={() => seek(0)}>
              {t("trainingStackAttack.replay")}
            </button>
          </>
        ) : replay ? (
          <button ref={action} className="pill" onClick={() => seek(null)}>
            {t("common.back")}
          </button>
        ) : (
          <>
            <div className="stack-turn" role="status">
              {[0, 1, 2].map((i) => (
                <b key={i}>
                  {i < g.darts
                    ? g.moves[g.moves.length - g.darts + i].label
                    : "·"}
                </b>
              ))}
              {move && (
                <strong>
                  {delta > 0 ? "+" : ""}
                  {delta}
                </strong>
              )}
              {end && !bot && automatic && t("scoring.takeout")}
            </div>
            {!automatic && !isTV && !bot && !end && (
              <div className="stack-pad">
                {[false, true].map((bonus) => (
                  <div key={String(bonus)}>
                    {["S", "D", "T"].map((kind, i) => {
                      const n = bonus ? target : target === 20 ? 19 : 20;
                      return (
                        <button
                          key={kind}
                          onClick={() =>
                            manual({
                              score: n * (i + 1),
                              segment: n,
                              label: kind + (bonus ? n : ""),
                            })
                          }
                        >
                          {kind}
                          {bonus ? target : ""} +{i + (bonus ? 3 : 1)}
                        </button>
                      );
                    })}
                  </div>
                ))}
                <div>
                  {[0, 25, 50].map((score) => (
                    <button
                      key={score}
                      onClick={() =>
                        manual({
                          score,
                          segment: null,
                          label: score ? String(score) : "×",
                        })
                      }
                    >
                      {score || t("trainingStackAttack.miss")}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
