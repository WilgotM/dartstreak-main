import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { Flag, Map, LocateFixed } from "lucide-react";
import { Compass, PuttCompass } from "../miniGolf/Compass";
import { courseOf, playerOf } from "../miniGolf/game";
import { powerPercent, sectorAt, type Stroke } from "../miniGolf/physics";
import type { GolfSession } from "../miniGolf/useGolfSession";
import type { View } from "./camera";
import { closestSection, cupRadius, type SkyHole } from "./courses";
import { defaultAim, puttFraction } from "./aim";

export default function SkyField({
  match,
  scene,
}: {
  match: GolfSession<SkyHole>;
  scene: RefObject<View | null>;
}) {
  const { t } = useTranslation();
  const { game, play, speed, onStroke, automatic, showGuide, transition, arrive } = match;
  const hole = courseOf(game);
  const player = playerOf(game);
  const frame = useRef<HTMLDivElement>(null);
  const [aim, setAim] = useState<Stroke | null>(null);
  const [overview, setOverview] = useState(false);
  const start = play?.flight.frames[0] ?? player.pos;
  const labels = useRef<HTMLDivElement>(null);
  const others = game.players.filter(
    (p) => p !== player && !p.sunk && p.scores[game.hole] > 0,
  );
  const target = defaultAim(hole, start);
  const putt = overview ? null : match.putt;
  const guide = !transition && !player.botLevelId && showGuide;
  const shot = aim ?? target;
  const remaining = hole.route.at(-1).s - closestSection(hole, start).s;
  useLayoutEffect(() => {
    if (transition || play || !showGuide) {
      setOverview(false);
      setAim(null);
    }
  }, [transition, play, showGuide, player.id, game.hole]);
  useLayoutEffect(() => {
    if ((!guide && !transition) || play) return;
    function switchCamera(event: KeyboardEvent) {
      if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return;
      if (document.querySelector("dialog[open], [role=dialog]")) return;
      if (event.key === "Escape" && (overview || transition)) event.preventDefault();
      if (event.repeat) return;
      if (transition && (event.key.toLowerCase() === "c" || event.key === "Escape")) {
        arrive();
        return;
      }
      if (event.key.toLowerCase() === "c") setOverview((value) => !value);
      if (event.key === "Escape") setOverview(false);
    }
    window.addEventListener("keydown", switchCamera);
    return () => window.removeEventListener("keydown", switchCamera);
  }, [guide, play, transition, arrive, overview]);
  // Feed the animation loop without putting per-frame camera updates in React.
  useLayoutEffect(() => {
    scene.current = {
      hole,
      transition,
      arrive,
      play,
      speed,
      frame: frame.current,
      mode: overview && !play ? "overview" : "play",
      pos: player.pos,
      colour: player.color,
      sunk: player.sunk,
      putt,
      aim: guide && !match.putt ? shot : null,
      labels: labels.current,
      others,
    };
    return () => {
      scene.current = null;
    };
  });

  const camera = t(
    transition
      ? "trainingMiniGolf3d.skipCamera"
      : overview
        ? "trainingMiniGolf3d.return"
        : "trainingMiniGolf3d.overview",
  );
  return (
    <>
      <div className="mg3-frame" ref={frame} data-putting={!!putt}>
        {guide && putt && (
          <PuttCompass
            size={puttFraction * 250 + "cqmin"}
            pin={target}
            radius={cupRadius / putt.radius}
            onStroke={onStroke}
          />
        )}
      </div>
      <div className="mg3-labels" aria-hidden ref={labels} hidden={!!putt}>
        {[player, ...others].map((p) => (
          <span key={p.id} style={{ borderColor: p.color }}>
            {p.name}
          </span>
        ))}
      </div>
      <aside className="mg-hole mg3-hole">
        <span>
          <Flag aria-hidden size={15} fill="currentColor" />
          {t("trainingMiniGolf.hole", {
            index: game.hole + 1,
            length: game.courses.length,
          })}
          {" · "}
          {game.courses.length > 5
            ? t("trainingMiniGolf.world." + hole.world)
            : t("trainingMiniGolf3d.par", { count: hole.par })}
        </span>
        <strong>{t("trainingMiniGolf3d.course." + hole.name)}</strong>
        <div className="mg-guide">
          {match.putt
            ? t("trainingMiniGolf.putt")
            : remaining < 40 &&
                (hole.world === "jurassic" ||
                  hole.world === "toybox" ||
                  hole.world === "carnival")
              ? t("trainingMiniGolf3d.approach." + hole.name)
              : t("trainingMiniGolf3d.hint." + hole.name)}
        </div>
      </aside>
      <button
        type="button"
        className="mg3-camera mg-icon"
        aria-label={camera}
        title={camera + " (C)"}
        aria-keyshortcuts="C"
        aria-pressed={overview || !!transition}
        disabled={!!play}
        onClick={transition ? arrive : () => setOverview(!overview)}
      >
        {overview || transition ? <LocateFixed aria-hidden /> : <Map aria-hidden />}
      </button>
      {guide && !match.putt && (
        <div className="mg3-wheel" data-auto={automatic}>
          <div className="mg3-dial">
            <Compass
              size={350}
              aim={shot}
              onAim={setAim}
              onStroke={onStroke}
              autoFocus
              preview
            />
          </div>
          <span>
            {automatic
              ? t("trainingMiniGolf3d.guide", {
                  sector: sectorAt(shot.angle),
                  power: powerPercent(shot),
                })
              : t("trainingMiniGolf3d.manual")}
          </span>
        </div>
      )}
    </>
  );
}
