import Course from "@/features/party/golf/Course";
import TVShelf from "./TVShelf";
import { isTV } from "@/tv";
import { Footer } from "@/components/AppLayout";
import { BoardControls } from "@/features/scoring/BoardControls";
import {
  Link,
  Navigate,
  Outlet,
  useMatch,
  useNavigate,
} from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ChevronRight } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import PartyBoard from "@/features/party/PartyBoard";
import usePartyNames from "@/features/party/usePartyNames";
import { partyLimit } from "@/features/party/partyNames";
import { PlayerMenu } from "@/features/party/PartyPlayerMenu";
import "@/features/party/party.css";
import "@/styles/games.css";

function GridArt() {
  return (
    <svg
      viewBox="0 0 170 170"
      fill="none"
      strokeLinecap="round"
      strokeWidth="6"
    >
      <path
        d="M56 5v160M114 5v160M5 56h160M5 114h160"
        stroke="#424347"
        strokeWidth="2"
      />
      <path
        d="m18 18 24 24m0-24L18 42m55 31 24 24m0-24L73 97m55 31 24 24m0-24-24 24"
        stroke="var(--mint)"
      />
      <g stroke="#e5e3dd">
        <circle cx="85" cy="30" r="15" />
        <circle cx="30" cy="140" r="15" />
        <circle cx="140" cy="85" r="15" />
      </g>
    </svg>
  );
}

export default function TrainingHub() {
  const slug = useMatch("/training/:slug")?.params.slug?.toLowerCase();
  const roster = usePartyNames();
  const navigate = useNavigate();
  const limit = (game: string) =>
    partyLimit(game, roster.names.length, !!roster.group.botLevelId);
  const { t } = useTranslation();
  const { user } = useAuth();
  const games = [
    {
      slug: "tic-tac-toe",
      title: t("trainingTicTacToe.title"),
      description: t("party.gridSummary"),
      art: <GridArt />,
    },
    {
      slug: "red-zone",
      title: t("trainingRedZone.title"),
      description: t("party.zoneSummary"),
      art: <PartyBoard danger={[1, 18, 4, 13, 6, 10]} />,
    },
    {
      slug: "last-orders",
      title: t("trainingLastOrders.title"),
      description: t("trainingLastOrders.summary"),
      art: <img src="/last-orders/mode-party.webp" alt="" />,
    },
    {
      slug: "golf",
      title: t("trainingGolf.title"),
      description: t("trainingGolf.summary"),
      art: <Course hole={7} />,
    },
    {
      slug: "mini-golf",
      title: t("trainingMiniGolf.title"),
      description: t("trainingMiniGolf.summary"),
      art: <img src="/mini-golf/logo.webp" alt="" />,
    },
    {
      slug: "mini-golf-3d",
      title: t("trainingMiniGolf3d.title"),
      description: t("trainingMiniGolf3d.summary"),
      art: <img src="/mini-golf-3d/logo.webp" alt="" />,
    },
    {
      slug: "bowling",
      title: t("trainingBowling.title"),
      description: t("trainingBowling.summary"),
      art: <img src="/bowling/logo.webp" alt="" />,
    },
    {
      slug: "curling",
      title: t("trainingCurling.title"),
      description: t("trainingCurling.summary"),
      art: <img src="/curling/logo.webp" alt="" />,
    },
    {
      slug: "stack-attack",
      title: t("trainingStackAttack.title"),
      description: t("trainingStackAttack.summary"),
      art: <img src="/stack-attack/logo.webp" alt="" />,
    },
    {
      slug: "4-in-a-row",
      title: t("trainingFourInARow.title"),
      description: t("trainingFourInARow.summary"),
      art: <img src="/four-in-a-row/board.webp" alt="" />,
    },
    {
      slug: "fleet-hunter",
      title: t("trainingFleetHunter.title"),
      description: t("trainingFleetHunter.summary"),
      art: <img src="/fleet-hunter/logo.webp" alt="" />,
    },
    {
      slug: "the-board-is-lava",
      title: t("trainingBoardIsLava.title"),
      description: t("trainingBoardIsLava.summary"),
      art: <img src="/board-is-lava/island.webp" alt="" />,
    },
  ];
  // These games ask for a missing group after course or mode selection.
  const hasLobby = [
    "mini-golf",
    "mini-golf-3d",
    "bowling",
    "curling",
    "stack-attack",
    "the-board-is-lava",
    "fleet-hunter",
    "last-orders",
  ].includes(slug);
  if (!isTV && slug && limit(slug)) return <Navigate to="/training" replace />;
  if (slug && (isTV ? roster.names.length && !limit(slug) : roster.names.length || hasLobby))
    return <Outlet context={roster.group} />;
  return (
    <div className="game-hub page-width">
      <header className="game-heading">
        <h1 className="page-title">{t("titan.games")}</h1>
        {isTV && <BoardControls guest />}
        <PlayerMenu
          roster={roster}
          key={slug}
          slug={isTV || !roster.names.length ? slug : undefined}
          onCancel={
            slug ? () => navigate("/training", { replace: true }) : undefined
          }
        />
      </header>
      {isTV ? (
        <TVShelf games={games} needsPlayers={(game) => !roster.names.length || !!limit(game)} />
      ) : (
        <div className="game-list">
          {games.map(({ slug, title, description, art }) => {
            const reason = !isTV && limit(slug);
            const className = "game-link game-" + slug;
            const content = (
              <>
                <div className="game-art" aria-hidden>
                  {art}
                </div>
                <div>
                  <h2>
                    {title}
                    {!reason && <ChevronRight aria-hidden size={19} />}
                  </h2>
                  <p>
                    {reason
                      ? t(reason, { count: roster.names.length })
                      : description}
                  </p>
                </div>
              </>
            );
            return reason ? (
              <div key={slug} className={className} aria-disabled="true">
                {content}
              </div>
            ) : (
              <Link key={slug} className={className} to={"/training/" + slug}>
                {content}
              </Link>
            );
          })}
        </div>
      )}
      {!isTV && !user && <BoardControls guest />}
      {!user && (
        <Link className="text-action" to="/auth">
          {t("auth.login")}
        </Link>
      )}
      <Footer />
    </div>
  );
}
