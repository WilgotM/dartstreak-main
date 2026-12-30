import { useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { PartyPlayer } from "../usePartyPlayers";
import { courseOf, playerOf, startGolf, type RoundOptions } from "./game";
import { holesPerWorld } from "./worlds";
import Field from "./Field";
import { HoleInfo, ManualHint } from "./Scoreboard";
import GolfMatch from "./GolfMatch";
import type { GolfSession } from "./useGolfSession";
import type { Course } from "./courses";

interface MatchProps {
  players: PartyPlayer[];
  options: RoundOptions;
  paused: boolean;
  tools: ReactNode;
  onRestart: (finished: boolean) => void;
  onMenu: () => void;
}

export default function Match({ players, options, ...props }: MatchProps) {
  return (
    <GolfMatch {...props} start={() => startGolf(players, options)}>
      {(match) => <FlatField match={match} />}
    </GolfMatch>
  );
}

function FlatField({ match }: { match: GolfSession<Course> }) {
  const { t } = useTranslation();
  const infoRef = useRef<HTMLElement>(null);
  const { game, play, speed, automatic, onStroke } = match;
  const golfer = playerOf(game);
  const course = courseOf(game);
  const world = course.world;
  const firstHole = Math.floor(game.hole / holesPerWorld) * holesPerWorld + 1;
  return (
    <>
      {match.travelling && (
        <div className="mg-travel" role="status">
          <img src={`/mini-golf/${world}.svg`} alt="" />
          <svg className="mg-flight" aria-hidden viewBox="0 0 640 230">
            <path
              d="M-25 210Q177 -71 434 142"
              stroke="white"
              fill="none"
              strokeWidth="4"
              strokeDasharray="9 10"
              pathLength="500"
            />
            <g>
              <circle cy="3" r="13" fill="#20437266" />
              <circle r="13" fill="#d2e8ff" />
              <circle cy="-3" cx="-2" r="10" fill="white" />
            </g>
          </svg>
          <div>
            <span>
              {t("trainingMiniGolf.setup.arrival")} ·{" "}
              {t("trainingMiniGolf.setup.range", {
                from: firstHole,
                to: firstHole + holesPerWorld - 1,
              })}
            </span>
            <strong>{t("trainingMiniGolf.world." + world)}</strong>
          </div>
        </div>
      )}
      <HoleInfo
        ref={infoRef}
        game={game}
        automatic={automatic}
        play={play}
        putting={!!match.putt}
      />
      <Field
        key={game.hole}
        infoRef={infoRef}
        course={course}
        putt={match.putt}
        pos={golfer.pos}
        name={golfer.name}
        others={game.players.filter(p => p !== golfer && !p.sunk && p.scores[game.hole] > 0)}
        colour={golfer.color}
        play={play}
        speed={speed}
        sunk={golfer.sunk}
        showGuide={match.showGuide}
        onStroke={onStroke}
      />
      {onStroke && <ManualHint />}
    </>
  );
}
