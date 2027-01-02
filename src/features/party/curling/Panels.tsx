import { memo } from "react";
import { useTranslation } from "react-i18next";
import { ChevronRight, RotateCcw, Trophy } from "lucide-react";
import { isTV } from "@/tv";
import PartyPanel, { type PanelProps } from "../PartyPanel";
import { standings, type Game } from "./game";

export function Panel(props: PanelProps) {
  return (
    <PartyPanel prefix="curl"
      fallbackFocus=".curl-again, .curl-go, .curl-hit, .curl-match .match-menu-trigger:enabled"
      {...props} />
  );
}

export function Rules({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Panel title={t("trainingCurling.rules.title")} onClose={onClose} className="curl-rules">
      {["aim", "turn", "party", "classic"].map((key) => (
        <div key={key}>
          <h3>{t("trainingCurling.rules." + key + ".title")}</h3>
          <p>{t("trainingCurling.rules." + key + ".body")}</p>
        </div>
      ))}
      {!isTV && <p>{t("trainingCurling.setup.manual")}</p>}
      <button className="pill" type="button" onClick={onClose} data-tv-autofocus>
        {t("common.close")}
      </button>
    </Panel>
  );
}

export const StoneIcon = memo(function StoneIcon({ colour }: { colour: string }) {
  return (
    <svg className="curl-rock" viewBox="0 0 42 32" fill="none" aria-hidden>
      <rect x="1" y="12" width="40" height="19" rx="9.5" fill="#7288a2" />
      <path d="M2 25h38a10 10 0 0 1-9 6H11a10 10 0 0 1-9-6Z" fill="#374c66" />
      <path d="M1 21h40v2H1z" fill="#c6d9eb" />
      <rect x="6" y="10" width="30" height="8" rx="4" fill={colour} />
      <path d="M12 12V8q0-5 5-5h12" stroke={colour} strokeWidth="5.5" strokeLinecap="round" />
      <path d="M16 2h12M10 12h16" stroke="white" opacity=".47" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
});

export function Scorecard({ game }: { game: Game }) {
  const { t } = useTranslation();
  return (
    <table className="curl-table">
      <thead>
        <tr>
          <th>{t("trainingCurling.player")}</th>
          {Array.from({ length: game.length }, (_, i) => <th key={i}>{i + 1}</th>)}
          <th>{t("trainingCurling.total")}</th>
        </tr>
      </thead>
      <tbody>
        {standings(game).map(({ player, rank, total, index, live }) => (
          <tr key={player.id} data-first={rank === 1}>
            <th scope="row">
              <span><b>{rank}</b><StoneIcon colour={player.color} /><span>{player.name}</span></span>
            </th>
            {Array.from({ length: game.length }, (_, i) => (
              <td key={i}>{game.history[i]?.[index] ?? (game.end === i ? live : "–")}</td>
            ))}
            <td>{total}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

interface ResultsProps {
  game: Game;
  onRestart: () => void;
  onReplay?: () => void;
  onMenu: () => void;
}

export function Results({ game, onRestart, onReplay, onMenu }: ResultsProps) {
  const { t } = useTranslation();
  const [winner, second] = standings(game);
  return (
    <section className="curl-results">
      <div className="curl-summary">
        <Trophy aria-hidden />
        <p>{t("trainingCurling.complete")}</p>
        <h1>{!second ? t("trainingCurling.solo", { count: winner.total })
          : winner.total === second.total ? t("trainingCurling.tie")
          : t("trainingCurling.winner", { player: winner.player.name })}</h1>
        <div className="curl-actions">
          <button type="button" className="pill curl-again" data-tv-autofocus onClick={onRestart}>
            <RotateCcw aria-hidden size={22} />{t("trainingCurling.again")}
          </button>
          {onReplay && (
            <button type="button" className="ghost-pill" onClick={onReplay}>
              {t("trainingCurling.replay")}
            </button>
          )}
          <button type="button" className="ghost-pill" onClick={onMenu}>
            {t("trainingCurling.menu")}<ChevronRight aria-hidden size={22} />
          </button>
        </div>
      </div>
      <Scorecard game={game} />
    </section>
  );
}
