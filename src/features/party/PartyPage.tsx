import { MatchMenu } from "./MatchMenu";
import { useTVBack } from "./useTVBack";
import { isTV } from "@/tv";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ChevronLeft,
  CircleHelp,
  Maximize,
  Minimize,
  type LucideIcon,
} from "lucide-react";
import { BoardFallback } from "@/features/scoring/BoardFallback";
import { AppLayout } from "@/components/AppLayout";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { PartyGame } from "@/features/party/usePartyPlayers";
import "@/features/party/party.css";

interface PartyPageProps {
  game: PartyGame;
  finished: boolean;
  stage: "setup" | "bull" | "match";
  children: ReactNode;
  onBack: () => void;
  matchInfo?: ReactNode;
  rules: ReactNode;
  actions?: { label: string; icon: LucideIcon; onClick: () => void }[];
}

export default function PartyPage({
  game,
  stage,
  finished,
  children,
  actions,
  matchInfo,
  rules,
  onBack,
}: PartyPageProps) {
  const { t } = useTranslation();
  const [fullscreen, setFullscreen] = useState(
    Boolean(document.fullscreenElement),
  );
  const [fullscreenError, setFullscreenError] = useState(false);
  const ownFullscreen = useRef(false);
  const screen = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const changed = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", changed);
    return () => {
      document.removeEventListener("fullscreenchange", changed);
      if (ownFullscreen.current && document.fullscreenElement)
        void document.exitFullscreen().catch(() => {});
    };
  }, []);

  useLayoutEffect(() => {
    if (window.scrollY) window.scrollTo(0, 0);
    screen.current?.focus({ preventScroll: true });
  }, [stage]);

  const toggleFullscreen = async () => {
    setFullscreenError(false);
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
        ownFullscreen.current = true;
      }
    } catch {
      setFullscreenError(true);
    }
  };

  const setup = stage === "setup";
  const [leaving, setLeaving] = useState(false);
  const [help, setHelp] = useState(false);
  useTVBack(stage === "bull" ? onBack : null);
  const grid = game === "trainingTicTacToe";
  const backLabel = t("common.cancel");
  const helpLabel = t(game + ".rules.title");
  const fullscreenLabel = fullscreen
    ? t("trainingTicTacToe.actions.exitFullscreen")
    : t("trainingTicTacToe.actions.enterFullscreen");

  return (
    <AppLayout hideNav={isTV || !setup || fullscreen}>
      <div
        className="party"
        data-game={game}
        data-stage={stage}
        data-tv-playing={stage === "match" && !finished}
        data-fullscreen={fullscreen}
        ref={screen}
        tabIndex={-1}
      >
        <Dialog open={help} onOpenChange={setHelp}>
          <header className="party-toolbar">
            {stage === "match" ? (
              <>
                <MatchMenu
                  onExit={() => setLeaving(true)}
                  disabled={help || leaving}
                >
                  {actions?.map(({ label, onClick }) => (
                    <button type="button" key={label} onClick={onClick}>
                      {label}
                    </button>
                  ))}
                  <button type="button" onClick={() => setHelp(true)}>
                    {helpLabel}
                  </button>
                  {!isTV && document.fullscreenEnabled && (
                    <button type="button" onClick={toggleFullscreen}>
                      {fullscreenLabel}
                    </button>
                  )}
                </MatchMenu>
                <h1>{t(game + ".title")}</h1>
                {matchInfo}
              </>
            ) : (
              <>
                {setup ? (
                  <Link to="/training" className="party-tool party-back">
                    <ChevronLeft aria-hidden />
                    {t("common.back")}
                  </Link>
                ) : (
                  <>
                    <button
                      type="button"
                      className="party-tool party-back"
                      onClick={onBack}
                      aria-label={backLabel}
                      title={backLabel}
                    >
                      <ChevronLeft aria-hidden />
                      <span>{backLabel}</span>
                    </button>
                    <h1>{t(game + ".title")}</h1>
                  </>
                )}
                <div className="party-tools">
                  {actions?.map(({ label, icon: Icon, onClick }) => (
                    <button
                      key={label}
                      type="button"
                      className="party-tool"
                      onClick={onClick}
                      aria-label={label}
                      title={label}
                    >
                      <Icon aria-hidden />
                      <span>{label}</span>
                    </button>
                  ))}
                  <DialogTrigger
                    className="party-tool"
                    aria-label={helpLabel}
                    title={helpLabel}
                  >
                    <CircleHelp aria-hidden />
                    <span>{helpLabel}</span>
                  </DialogTrigger>
                  {!isTV && document.fullscreenEnabled && (
                    <button
                      type="button"
                      className="circle-button"
                      onClick={toggleFullscreen}
                      aria-label={fullscreenLabel}
                      title={fullscreenLabel}
                    >
                      {fullscreen ? (
                        <Minimize size={18} aria-hidden />
                      ) : (
                        <Maximize size={18} aria-hidden />
                      )}
                    </button>
                  )}
                </div>
              </>
            )}
          </header>
          <DialogContent className="party-rules">
            <DialogTitle>
              {game === "trainingGolf"
                ? helpLabel
                : grid
                  ? t("trainingTicTacToe.help.title")
                  : t("trainingRedZone.rules.title")}
            </DialogTitle>
            <DialogDescription>
              {game === "trainingGolf"
                ? t("trainingGolf.summary")
                : grid
                  ? t("party.gridSummary")
                  : t("party.zoneSummary")}
            </DialogDescription>
            {rules}
          </DialogContent>
        </Dialog>
        {stage !== "setup" && <BoardFallback />}
        {fullscreenError && (
          <p className="party-error" role="alert">
            {t("dartControls.fullscreenUnavailable")}
          </p>
        )}
        {leaving && (
          <Dialog open onOpenChange={setLeaving}>
            <DialogContent className="party-rules" aria-describedby={undefined}>
              <DialogTitle>{t("trainingLastOrders.confirmMenu")}</DialogTitle>
              <button className="pill" onClick={() => setLeaving(false)}>
                {t("common.cancel")}
              </button>
              <button
                className="ghost-pill"
                onClick={() => {
                  setLeaving(false);
                  onBack();
                }}
              >
                {t("trainingLastOrders.endGame")}
              </button>
            </DialogContent>
          </Dialog>
        )}
        {children}
      </div>
    </AppLayout>
  );
}
