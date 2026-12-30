import { isTV } from "@/tv";
import { TVChoice } from "@/components/TVChoice";
import { useState, useCallback, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { RotateCcw, RefreshCw, Minus, Plus, Undo2 } from "lucide-react";
import DartbotBoard3D from "@/components/training/DartbotBoard3D";
import { useBoard } from "@/features/scoring/useBoard";
import BullDecider from "@/features/party/BullDecider";
import PartyPage from "@/features/party/PartyPage";
import PartySetup from "@/features/party/PartySetup";
import usePartyPlayers from "@/features/party/usePartyPlayers";
import {
  DARTBOT_THROW_INTERVAL_MS,
  DARTBOT_TURN_PAUSE_MS,
} from "@/lib/dartbotTiming";
import {
  chooseTicTacToeDartbotAim,
  dartbotTurnForm,
  getDartbotLevel,
  simulateDartbotThrow,
  type DartbotThrow,
} from "@/lib/trainingDartbot";
import { findCheckoutRoutes } from "@/lib/trainingCheckout";
import {
  type Player,
  type Difficulty,
  type ThrowInputEntry,
  type RoundResult,
  type BoardCell,
  difficultyOrder,
  buildBoard,
  isCheckoutDifficulty,
  evaluateBoard,
  findTurnClaims,
} from "@/features/party/grid";
import TicTacToeBoard from "@/components/training/TicTacToeBoard";
import TicTacToeTurnPanel from "@/components/training/TicTacToeTurnPanel";
import "@/features/party/grid.css";

const levelKey = (difficulty: Difficulty) =>
  "trainingTicTacToe.difficulty." + difficulty;

interface TurnSnapshot {
  board: BoardCell[];
  currentPlayer: Player;
  throwsThisTurn: ThrowInputEntry[];
  pendingCellIds: number[];
  roundResult: RoundResult | null;
  roundsWon: Record<Player, number>;
  matchWinner: Player | null;
  isWaitingForTurnSwitch: boolean;
  botDarts: DartbotThrow[];
}

export default function TrainingTicTacToe() {
  const { t } = useTranslation();
  const setup = usePartyPlayers("trainingTicTacToe");
  const [stage, setStage] = useState<"setup" | "bull" | "match">("setup");
  const isTeamsReady = stage === "match";
  const teamSetup = { A: setup.players[0], B: setup.players[1] };
  const [difficulty, setDifficulty] = useState<Difficulty>("easy_scores");
  const [startingPlayer, setStartingPlayer] = useState<Player>("A");
  const [currentPlayer, setCurrentPlayer] = useState<Player>("A");
  const [board, setBoard] = useState<BoardCell[]>(() =>
    buildBoard("easy_scores"),
  );
  const [throwsThisTurn, setThrowsThisTurn] = useState<ThrowInputEntry[]>([]);
  const [pendingCellIds, setPendingCellIds] = useState<number[]>([]);
  const [roundsWon, setRoundsWon] = useState<Record<Player, number>>({
    A: 0,
    B: 0,
  });
  const [roundResult, setRoundResult] = useState<RoundResult | null>(null);

  const [targetLegs, setTargetLegs] = useState(0);
  const [matchWinner, setMatchWinner] = useState<Player | null>(null);
  const [isWaitingForTurnSwitch, setIsWaitingForTurnSwitch] = useState(false);
  const [undoHold, setUndoHold] = useState(false);
  const [history, setHistory] = useState<TurnSnapshot[]>([]);
  const [botDarts, setBotDarts] = useState<DartbotThrow[]>([]);
  const botForm = useRef(1);
  const botLevel = getDartbotLevel(setup.dartbot.levelId);
  const isBotTurn = setup.dartbot.enabled && currentPlayer === "B";
  const finishOnDouble = isCheckoutDifficulty(difficulty);
  const turnTotal = throwsThisTurn.reduce((sum, item) => sum + item.score, 0);
  const remainingDarts = Math.max(0, 3 - throwsThisTurn.length);

  const endTurnWithoutClaim = useCallback(() => {
    const snapshot: TurnSnapshot = {
      board,
      currentPlayer,
      throwsThisTurn,
      pendingCellIds,
      roundResult,
      roundsWon,
      matchWinner,
      isWaitingForTurnSwitch,
      botDarts,
    };
    if (isBotTurn) setHistory([]);
    else setHistory((prev) => [...prev, snapshot]);
    setUndoHold(false);
    setThrowsThisTurn([]);
    setPendingCellIds([]);
    setIsWaitingForTurnSwitch(false);
    setCurrentPlayer((prev) => (prev === "A" ? "B" : "A"));
  }, [
    board,
    botDarts,
    currentPlayer,
    isBotTurn,
    isWaitingForTurnSwitch,
    matchWinner,
    pendingCellIds,
    roundResult,
    roundsWon,
    throwsThisTurn,
  ]);

  const completeClaim = useCallback(
    (cellIds: number[]) => {
      const claimIds = cellIds.filter((cellId) => {
        const selectedCell = board.find((cell) => cell.id === cellId);
        return selectedCell && !selectedCell.owner;
      });
      if (claimIds.length === 0 || roundResult) return;

      const snapshot: TurnSnapshot = {
        board,
        currentPlayer,
        throwsThisTurn,
        pendingCellIds,
        roundResult,
        roundsWon,
        matchWinner,
        isWaitingForTurnSwitch,
        botDarts,
      };
      if (isBotTurn) setHistory([]);
      else setHistory((prev) => [...prev, snapshot]);
      setUndoHold(false);

      const updatedBoard = board.map((cell) =>
        claimIds.includes(cell.id) ? { ...cell, owner: currentPlayer } : cell,
      );

      setBoard(updatedBoard);
      setIsWaitingForTurnSwitch(false);
      setThrowsThisTurn([]);
      setPendingCellIds([]);

      const evaluated = evaluateBoard(updatedBoard);
      if (evaluated) {
        setRoundResult(evaluated);
        if (evaluated.winner) {
          const newScore = roundsWon[evaluated.winner] + 1;
          setRoundsWon((prev) => ({ ...prev, [evaluated.winner]: newScore }));
          if (targetLegs > 0 && newScore >= targetLegs)
            setMatchWinner(evaluated.winner);
        }
        return;
      }

      setCurrentPlayer((prev) => (prev === "A" ? "B" : "A"));
    },
    [
      board,
      botDarts,
      currentPlayer,
      isBotTurn,
      isWaitingForTurnSwitch,
      matchWinner,
      pendingCellIds,
      roundResult,
      roundsWon,
      targetLegs,
      throwsThisTurn,
    ],
  );

  const handleAddThrow = useCallback(
    (throwEntry: ThrowInputEntry) => {
      if (roundResult || isWaitingForTurnSwitch || throwsThisTurn.length >= 3)
        return;

      setUndoHold(false);
      const integerScore = Math.trunc(throwEntry.score);
      if (
        !Number.isInteger(integerScore) ||
        integerScore < 0 ||
        integerScore > 180
      )
        return;

      const nextThrows = [...throwsThisTurn, throwEntry];
      const nextPendingCellIds = findTurnClaims(
        board,
        nextThrows,
        finishOnDouble,
      );

      if (nextThrows.length < 3) {
        const nextRemainingDarts = 3 - nextThrows.length;
        const nextTurnTotal = nextThrows.reduce(
          (sum, item) => sum + item.score,
          0,
        );

        const anyCellPossible = board.some((cell) => {
          if (cell.owner) return false;
          const routes = findCheckoutRoutes({
            currentTotal: nextTurnTotal,
            target: cell.target,
            dartsLeft: nextRemainingDarts,
            finishOnDouble,
          });
          return routes.length > 0;
        });

        setThrowsThisTurn(nextThrows);
        setPendingCellIds(nextPendingCellIds);

        if (!anyCellPossible && nextPendingCellIds.length === 0) {
          setIsWaitingForTurnSwitch(true);
        }
        return;
      }

      setThrowsThisTurn(nextThrows);
      setPendingCellIds(nextPendingCellIds);
      setIsWaitingForTurnSwitch(nextPendingCellIds.length === 0);
    },
    [
      board,
      finishOnDouble,
      isWaitingForTurnSwitch,
      roundResult,
      throwsThisTurn,
    ],
  );

  const humanTurn = isTeamsReady && !isBotTurn && !roundResult && !matchWinner;
  const turnFinished = isWaitingForTurnSwitch || remainingDarts === 0;
  const { automatic } = useBoard({
    active: isTeamsReady,
    enabled: humanTurn && !turnFinished,
    onDart: handleAddThrow,
    onClear: () => {
      if (!humanTurn) return;
      // Taking out early claims the queued squares.
      if (pendingCellIds.length > 0) completeClaim(pendingCellIds);
      else if (turnFinished) endTurnWithoutClaim();
    },
  });
  const boardActive = humanTurn && automatic;

  // Clean up every delayed action when changing boards, opponents or leaving.
  useEffect(() => {
    if (!isTeamsReady || roundResult || matchWinner || boardActive || undoHold)
      return;
    if (!isWaitingForTurnSwitch && throwsThisTurn.length < 3) return;
    const timeout = window.setTimeout(
      () => {
        if (pendingCellIds.length > 0) completeClaim(pendingCellIds);
        else endTurnWithoutClaim();
      },
      isBotTurn ? DARTBOT_TURN_PAUSE_MS : 1200,
    );
    return () => window.clearTimeout(timeout);
  }, [
    boardActive,
    completeClaim,
    endTurnWithoutClaim,
    isBotTurn,
    isTeamsReady,
    isWaitingForTurnSwitch,
    matchWinner,
    pendingCellIds,
    roundResult,
    throwsThisTurn.length,
    undoHold,
  ]);

  useEffect(() => {
    if (
      !isTeamsReady ||
      !isBotTurn ||
      roundResult ||
      matchWinner ||
      isWaitingForTurnSwitch ||
      throwsThisTurn.length >= 3
    )
      return;
    const timeout = window.setTimeout(() => {
      if (pendingCellIds.length > 0) {
        completeClaim(pendingCellIds);
        return;
      }
      const aim = chooseTicTacToeDartbotAim(
        board,
        turnTotal,
        remainingDarts,
        finishOnDouble,
        botLevel,
      );
      if (!aim) {
        setIsWaitingForTurnSwitch(true);
        return;
      }
      if (throwsThisTurn.length === 0) botForm.current = dartbotTurnForm();
      const dart = simulateDartbotThrow(
        botLevel,
        aim.dart,
        Math.random,
        botForm.current,
      );
      setBotDarts((previous) =>
        throwsThisTurn.length === 0 ? [dart] : [...previous, dart],
      );
      handleAddThrow(dart);
    }, DARTBOT_THROW_INTERVAL_MS);
    return () => window.clearTimeout(timeout);
  }, [
    board,
    botLevel,
    completeClaim,
    finishOnDouble,
    handleAddThrow,
    isBotTurn,
    isTeamsReady,
    isWaitingForTurnSwitch,
    matchWinner,
    pendingCellIds,
    remainingDarts,
    roundResult,
    throwsThisTurn.length,
    turnTotal,
  ]);

  const handleUndoThrow = useCallback(() => {
    if (isBotTurn) return;
    if (roundResult === null && throwsThisTurn.length > 0) {
      const nextThrows = throwsThisTurn.slice(0, -1);
      setIsWaitingForTurnSwitch(false);
      setThrowsThisTurn(nextThrows);
      setPendingCellIds(findTurnClaims(board, nextThrows, finishOnDouble));
      setUndoHold(false);
      return;
    }
    const previous = history[history.length - 1];
    if (!previous) return;
    setHistory((prev) => prev.slice(0, -1));
    setBoard(previous.board);
    setCurrentPlayer(previous.currentPlayer);
    setThrowsThisTurn(previous.throwsThisTurn);
    setPendingCellIds(previous.pendingCellIds);
    setRoundResult(previous.roundResult);
    setRoundsWon(previous.roundsWon);
    setMatchWinner(previous.matchWinner);
    setIsWaitingForTurnSwitch(previous.isWaitingForTurnSwitch);
    setBotDarts(previous.botDarts);
    setUndoHold(true);
  }, [
    board,
    finishOnDouble,
    history,
    isBotTurn,
    roundResult,
    throwsThisTurn,
  ]);

  const resetRound = useCallback(
    (starter: Player, nextDifficulty: Difficulty = difficulty) => {
      setBoard(buildBoard(nextDifficulty));
      setBotDarts([]);
      setCurrentPlayer(starter);
      setThrowsThisTurn([]);
      setPendingCellIds([]);
      setRoundResult(null);
      setIsWaitingForTurnSwitch(false);
      setUndoHold(false);
      setHistory([]);
    },
    [difficulty],
  );

  const handleNewBoard = useCallback(() => {
    if (matchWinner) {
      setRoundsWon({ A: 0, B: 0 });
      setMatchWinner(null);
    }
    resetRound(startingPlayer);
  }, [matchWinner, resetRound, startingPlayer]);

  const handleResetMatch = useCallback(() => {
    setRoundsWon({ A: 0, B: 0 });
    setStartingPlayer("A");
    setMatchWinner(null);
    resetRound("A");
  }, [resetRound]);

  const startNextRound = useCallback(() => {
    const nextStarter: Player = startingPlayer === "A" ? "B" : "A";
    setStartingPlayer(nextStarter);
    resetRound(nextStarter);
  }, [resetRound, startingPlayer]);

  const winner = matchWinner || roundResult?.winner;
  const canUndo =
    !isBotTurn && (throwsThisTurn.length > 0 || history.length > 0);
  const actions = [
    {
      label: t("trainingTicTacToe.actions.newBoard"),
      icon: RefreshCw,
      onClick: handleNewBoard,
    },
    {
      label: t("trainingTicTacToe.actions.resetMatch"),
      icon: RotateCcw,
      onClick: handleResetMatch,
    },
  ];
  return (
    <PartyPage
      finished={!!roundResult}
      game={setup.game}
      stage={stage}
      onBack={() => setStage("setup")}
      actions={isTeamsReady ? actions : []}
      rules={
        <>
          <ol>
            {[
              t("trainingTicTacToe.rules.r1"),
              t("trainingTicTacToe.rules.r2"),
              t("trainingTicTacToe.rules.r3"),
              t("trainingTicTacToe.rules.r4"),
            ].map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ol>
          <details>
            <summary>{t("trainingTicTacToe.levels.title")}</summary>
            <dl>
              {difficultyOrder.map((level) => (
                <div key={level}>
                  <dt>{t(levelKey(level) + ".label")}</dt>
                  <dd>{t(levelKey(level) + ".description")}</dd>
                </div>
              ))}
            </dl>
          </details>
        </>
      }
    >
      {stage === "setup" ? (
        <PartySetup
          setup={setup}
          onStart={() => setStage("bull")}
          illustration={
            <div className="grid-emblem">
              {["×", "○", "", "", "×", "○", "○", "", "×"].map((item, i) => (
                <span key={i}>{item}</span>
              ))}
            </div>
          }
        >
          <div className="party-field">
            <label htmlFor="grid-level">{t("party.difficulty")}</label>
            {isTV ? (
              <TVChoice id="grid-level" title={t("party.difficulty")} value={difficulty}
                onChange={(level) => setDifficulty(level as Difficulty)}
                options={[...difficultyOrder].reverse().map((level) => ({
                  value: level, label: t(levelKey(level) + ".label"),
                }))}
              />
            ) : (
            <select
              id="grid-level"
              value={difficulty}
              onChange={(event) =>
                setDifficulty(event.target.value as Difficulty)
              }
            >
              {[...difficultyOrder].reverse().map((level) => (
                <option value={level} key={level}>
                  {t(levelKey(level) + ".label")}
                </option>
              ))}
            </select>
            )}
            <small>{t(levelKey(difficulty) + ".description")}</small>
          </div>
          <div className="grid-length">
            <span>{t("trainingTicTacToe.setup.legsToWin")}</span>
            <button
              type="button"
              className="circle-button"
              disabled={!targetLegs}
              aria-label={t("party.fewerLegs")}
              onClick={() => setTargetLegs((n) => n - 1)}
            >
              <Minus size={16} />
            </button>
            <b>{targetLegs || t("trainingTicTacToe.setup.unlimited")}</b>
            <button
              type="button"
              className="circle-button"
              disabled={targetLegs >= 99}
              aria-label={t("party.moreLegs")}
              onClick={() => setTargetLegs((n) => n + 1)}
            >
              <Plus size={16} />
            </button>
          </div>
        </PartySetup>
      ) : stage === "bull" ? (
        <BullDecider
          game={setup.game}
          players={setup.players}
          onStart={(ranked) => {
            const first = ranked[0].id as Player;
            setStartingPlayer(first);
            resetRound(first);
            setRoundsWon({ A: 0, B: 0 });
            setMatchWinner(null);
            setStage("match");
          }}
        />
      ) : (
        <div className="grid-play" data-bot-turn={isBotTurn && !roundResult}>
          <section>
            <div className="grid-teams">
              {(["A", "B"] as const).map((player) => (
                <div key={player} data-active={player === currentPlayer}>
                  <span style={{ color: teamSetup[player].color }}>
                    {player === "A" ? "×" : "○"}
                  </span>
                  <bdi>{teamSetup[player].name}</bdi>
                  <strong>{roundsWon[player]}</strong>
                </div>
              ))}
            </div>
            <TicTacToeBoard
              board={board}
              players={teamSetup}
              pending={pendingCellIds}
              winner={roundResult}
              disabled={
                isBotTurn || !!roundResult || (boardActive && turnFinished)
              }
              total={turnTotal}
              darts={remainingDarts}
              double={finishOnDouble}
            />
          </section>
          {roundResult ? (
            <section className="grid-result">
              <h2>
                {winner
                  ? matchWinner
                    ? t("trainingTicTacToe.result.matchWinnerSubtitle", {
                        player: teamSetup[winner].name,
                        score:
                          roundsWon[winner] +
                          "–" +
                          roundsWon[winner === "A" ? "B" : "A"],
                      })
                    : t("party.roundWinner", { player: teamSetup[winner].name })
                  : t("trainingTicTacToe.result.draw")}
              </h2>
              <div className="grid-result-actions">
                <button
                  className="pill"
                  onClick={matchWinner ? handleResetMatch : startNextRound}
                >
                  {matchWinner
                    ? t("trainingTicTacToe.result.playAgain")
                    : t("trainingTicTacToe.actions.nextRound")}
                </button>
                <button
                  className="ghost-pill"
                  disabled={!canUndo}
                  onClick={handleUndoThrow}
                >
                  <Undo2 aria-hidden />
                  {t("trainingTicTacToe.turn.undo")}
                </button>
              </div>
            </section>
          ) : (
            <TicTacToeTurnPanel
              key={currentPlayer}
              player={teamSetup[currentPlayer].name}
              throws={throwsThisTurn}
              automatic={boardActive}
              waiting={boardActive ? turnFinished : isWaitingForTurnSwitch}
              disabled={isBotTurn}
              canUndo={canUndo}
              onAddThrow={handleAddThrow}
              onUndo={handleUndoThrow}
              targetLegs={targetLegs}
            />
          )}
          {setup.dartbot.enabled && (
            <DartbotBoard3D
              darts={botDarts}
              color={teamSetup.B.color}
              active={isBotTurn && !roundResult}
              level={botLevel}
            />
          )}
        </div>
      )}
    </PartyPage>
  );
}
