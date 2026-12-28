import {
  memo,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ArrowUp, ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { partyCapacity } from "@/features/party/partyNames";

type Game = {
  slug: string;
  title: string;
  description: string;
  art: ReactNode;
};

const Tile = memo(function Tile({
  game,
  current,
  index,
  highlight,
}: {
  game: Game;
  current: boolean;
  index: number;
  highlight: (index: number) => void;
}) {
  return (
    <Link
      to={"/training/" + game.slug}
      className={"game-link game-" + game.slug}
      data-current={current}
      onFocus={() => highlight(index)}
    >
      <div className="game-art" aria-hidden>
        {game.art}
      </div>
      <h2>{game.title}</h2>
    </Link>
  );
});

// Keep all tiles mounted. Moving focus swaps the spotlight without remounting
// the board artwork, scrolling the document or measuring the other controls.
export default function TVShelf({ games, needsPlayers }: {
  games: Game[];
  needsPlayers: (slug: string) => boolean;
}) {
  const { t } = useTranslation();
  const [selected, select] = useState(0);
  const [preview, show] = useState(0);
  const lastMove = useRef(-Infinity);
  const pending = useRef<number | undefined>(undefined);
  useEffect(() => () => clearTimeout(pending.current), []);
  const [fast, setFast] = useState(false);
  const highlight = useCallback((index: number) => {
    // The ring and rail respond on every press. During held-key repeats,
    // skip decoding and painting artwork for games we only pass through.
    select(index);
    clearTimeout(pending.current);
    const now = performance.now();
    const repeating = now - lastMove.current < 175;
    lastMove.current = now;
    setFast(repeating);
    // Let the compositor present the new focus before painting the backdrop.
    pending.current = window.setTimeout(
      () => {
        show(index);
        setFast(false);
      },
      repeating ? 125 : 32,
    );
  }, []);
  const game = games[preview];
  const { minimum, maximum } = partyCapacity(game.slug);
  const start = Math.max(0, Math.min(selected - 2, games.length - 5));
  return (
    <>
      <section className={"tv-feature game-" + game.slug} aria-live="polite">
        <div className="tv-landscape" aria-hidden />
        <div className="tv-feature-art" key={game.slug} aria-hidden>
          {game.art}
        </div>
        <div className="tv-copy" key={"copy-" + game.slug}>
          <span>
            {minimum === maximum
              ? t("party.players.count", { count: maximum })
              : t("party.players.range", { minimum, maximum })}
          </span>
          <h2>{game.title}</h2>
          <p>{game.description}</p>
        </div>
      </section>
      <div className="tv-window">
        <div
          className="game-list"
          data-fast={fast}
          style={{ transform: `translateX(-${start * 20}%)` }}
        >
          {games.map((item, index) => (
            <Tile
              key={item.slug}
              game={item}
              index={index}
              current={index === selected}
              highlight={highlight}
            />
          ))}
        </div>
      </div>
      <div className="tv-remote" aria-hidden>
        <div className="tv-hints">
          <span><kbd>OK</kbd>{needsPlayers(games[selected].slug) ? t("party.choosePlayers") : t("party.openGame")}</span>
          <span><ArrowUp size={23} />{t("party.playersMenu")}</span>
        </div>
        <div className="tv-position">
          <span style={{ transform: `translateX(${selected * 100}%)` }} />
          {games.map(({ slug }) => <i key={slug} />)}
        </div>
        <div className="tv-counter">
          <ChevronLeft size={24} opacity={selected === 0 ? 0.3 : 1} />
          <span>{selected + 1} / {games.length}</span>
          <ChevronRight size={24} opacity={selected === games.length - 1 ? 0.3 : 1} />
        </div>
      </div>
    </>
  );
}
