import { useId, type CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import { columns, dropTime, type Board } from "./game";

export function Title() {
  const { t } = useTranslation();
  const title = t("trainingFourInARow.title");
  return (
    <h1 className="four-title" aria-label={title}>
      <span aria-hidden="true">
        <b>{title.slice(0, 1)}</b>
        {title.slice(1, -3)}
        <b>{title.slice(-3)}</b>
      </span>
    </h1>
  );
}

// Coordinates are shared by the bore, the travelling disc and the win stroke.
const pitch = 85.5;
const x = (index: number) => 68.5 + (index % columns) * pitch;
const y = (index: number) => 60 + Math.floor(index / columns) * pitch;

function Disc({ id, red }: { id: string; red: boolean }) {
  const [light, mid, deep, edge, shade] = red
    ? ["#ff909b", "#ff3d4e", "#df122a", "#a60e22", "#560315"]
    : ["#fff7b2", "#ffdc4c", "#f6bd18", "#c9940d", "#81520a"];
  return (
    <>
      <linearGradient id={id + "-rim"} x1=".26" y1="0" x2=".7" y2="1">
        <stop stopColor={light} />
        <stop offset=".18" stopColor={mid} />
        <stop offset=".65" stopColor={deep} />
        <stop offset="1" stopColor={edge} />
      </linearGradient>
      <radialGradient id={id + "-face"} cx=".31" cy=".28" r=".74">
        <stop stopColor={light} />
        <stop offset=".47" stopColor={mid} />
        <stop offset=".84" stopColor={deep} />
        <stop offset="1" stopColor={edge} />
      </radialGradient>
      <g id={id}>
        <circle r="35.2" cy="1" fill="#010414" opacity=".8" />
        <circle r="34.4" fill={`url(#${id}-rim)`} stroke={shade} strokeWidth=".75" />
        <circle r="29" fill="none" stroke={shade} strokeOpacity=".22" strokeWidth="1.4" />
        <circle r="26.4" fill={`url(#${id}-face)`} stroke={edge} strokeWidth="2.3" />
        <circle r="20" fill="none" stroke="white" strokeWidth="1.4" strokeOpacity=".23" />
        <path
          d="M-23 13A26 26 0 0 1 4-25"
          stroke={light}
          strokeWidth="2.6"
          strokeLinecap="round"
          fill="none"
          opacity=".69"
        />
        <path d="M-23-8Q-15-26 6-21Q15-18 17-11Q6-15-3-7Q-12 0-23-2Z" fill="white" opacity=".12" />
        <path
          d="M-13 30Q18 41 32 9"
          fill="none"
          stroke={shade}
          strokeLinecap="round"
          strokeWidth="1.8"
          opacity=".28"
        />
      </g>
    </>
  );
}

interface ArtworkProps {
  board: Board;
  line?: number[] | null;
  preview?: number | null;
  still?: boolean;
}

export function Artwork({ board, line, preview, still }: ArtworkProps) {
  const id = useId();
  const first = line?.[0];
  const last = line?.at(-1);
  return (
    <svg className="four-board" viewBox="0 0 650 570" aria-hidden="true" data-still={still}>
      <defs>
        <linearGradient id={id + "-blue"} x2="0" y2="1">
          <stop stopColor="#3f7eff" />
          <stop offset=".45" stopColor="#1f54d4" />
          <stop offset="1" stopColor="#113a9c" />
        </linearGradient>
        <radialGradient id={id + "-sheen"} cx="0" cy="0" r=".68">
          <stop stopColor="#f4faff" stopOpacity=".33" />
          <stop offset="1" stopColor="#f4faff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id + "-hole"}>
          <stop offset=".81" stopColor="#060918" />
          <stop offset=".88" stopColor="#03081b" />
          <stop offset=".91" stopColor="#071d4d" />
          <stop offset="1" stopColor="#103881" />
        </radialGradient>
        <Disc id={id + "-0"} red />
        <Disc id={id + "-1"} red={false} />
        <clipPath id={id + "-slots"}>
          {board.map((_, i) => (
            <circle key={i} cx={x(i)} cy={y(i)} r="35.7" />
          ))}
        </clipPath>
        <path
          id={id + "-stand"}
          d="M.8 568 34 513.5 59.4 514.2 49.5 568Z"
          fill="#173e9d"
          stroke="#6981ab"
          strokeWidth="1"
        />
      </defs>
      <rect x="3.5" y="1" width="643" height="546.5" rx="29" fill={`url(#${id}-blue)`} />
      <rect
        x="3.5"
        y="1"
        width="643"
        height="546.5"
        rx="29"
        fill={`url(#${id}-sheen)`}
        stroke="#e1eaff"
        strokeOpacity=".5"
        strokeWidth="1.6"
      />
      {board.map((_, i) => (
        <circle key={i} cx={x(i)} cy={y(i)} r="38.8" fill={`url(#${id}-hole)`} />
      ))}
      <g clipPath={`url(#${id}-slots)`}>
        {board.map((piece, i) =>
          piece === null ? null : (
            <g
              key={i + "-" + piece}
              transform={`translate(${x(i)} ${y(i)})`}
              data-disc={piece}
              data-cell={i}
            >
              <g
                className="four-drop"
                style={
                  { "--fall": -(y(i) + 38) + "px", "--time": dropTime(i) + "ms" } as CSSProperties
                }
              >
                <use href={`#${id}-${piece}`} />
              </g>
            </g>
          ),
        )}
        {preview != null && (
          <circle
            cx={x(preview)}
            cy={y(preview)}
            r="31"
            fill="var(--player)"
            fillOpacity=".23"
            stroke="var(--player)"
            strokeWidth="2"
            opacity=".86"
          />
        )}
      </g>
      <use href={"#" + id + "-stand"} />
      <use href={"#" + id + "-stand"} transform="translate(650) scale(-1 1)" />
      {!!line?.length && (
        <path
          className="four-line"
          d={`M${x(first)} ${y(first)} L${x(last)} ${y(last)}`}
          pathLength="1"
          stroke="#fff"
          strokeWidth="10"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}
