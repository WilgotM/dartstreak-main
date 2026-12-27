import { useTranslation } from "react-i18next";
import { capsToWin, glassSize } from "./game";

export function Sign() {
  const { t } = useTranslation();
  return (
    <img
      className="lo-sign"
      src="/last-orders/sign.webp"
      alt={t("trainingLastOrders.title")}
      draggable={false}
    />
  );
}

// Give the painted lettering the uneven baseline of a pub sign.
export function Lettering({ text }: { text: string }) {
  return (
    <span className="lo-lettering">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.split(" ").map((word, i) => (
          <span key={i}>
            {i > 0 && " "}
            <span className="lo-word">
              {Array.from(word).map((letter, j) => (
                <span key={j}>{letter}</span>
              ))}
            </span>
          </span>
        ))}
      </span>
    </span>
  );
}

export function Caps({ count }: { count: number }) {
  const { t } = useTranslation();
  return (
    <span className="lo-caps" role="img" aria-label={t("trainingLastOrders.caps", { count })}>
      {Array.from({ length: capsToWin }, (_, i) => (
        <span key={i} className={count > i ? "lo-cap" : undefined} />
      ))}
    </span>
  );
}

export function DartIcon() {
  return (
    <svg
      viewBox="0 0 52 38"
      fill="none"
      stroke="currentColor"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 31 48 2" strokeWidth="1.7" />
      <path d="M7 29 32 12" strokeWidth="4" />
      <path
        d="M6 30 18 22 17 10 5 18Z M6 30 18 22 29 27 17 35Z"
        fill="#211109"
        strokeWidth="1.5"
      />
    </svg>
  );
}

interface MugProps {
  ml: number;
  keg: boolean;
  frozen: boolean;
}

function Overflow() {
  return (
    <span className="lo-overflow">
      <img className="lo-spill" src="/last-orders/spill.webp" alt="" draggable={false} />
      {Array.from({ length: 18 }, (_, i) => (
        <i
          key={i}
          style={
            {
              "--side": i % 2 ? -1 : 1,
              "--flight": 46 + ((i * 13) % 46),
              "--rise": 12 + ((i * 7) % 25),
              "--lag": (i * 37) % 310,
            } as React.CSSProperties
          }
        />
      ))}
    </span>
  );
}

function Frost() {
  return (
    <svg className="lo-ice" viewBox="0 0 304 354" aria-hidden="true">
      <path
        fill="#d2f8ff"
        fillOpacity=".42"
        d="M47 48Q134 70 217 48L216 105 205 92 197 132 183 77 176 95 167 72 146 84 136 119 121 77 111 88 100 74 87 130 74 83 66 105 57 87 49 159Z"
      />
      <g
        fill="none"
        stroke="#f6feff"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="4"
      >
        {[0, 60, 120, 180, 240, 300].map((angle) => (
          <path
            key={angle}
            transform={`rotate(${angle} 132 157)`}
            d="M132 157V107M121 113L132 123 143 113M118 131L132 139 146 131"
          />
        ))}
      </g>
      <path
        fill="#e1fbff"
        fillOpacity=".6"
        d="M54 251 64 199 73 227 91 214 98 227 105 211 115 236 159 246 175 213 189 234 204 190 210 253Z"
      />
    </svg>
  );
}

// The three transparent layers have the same 304 × 354 registration.
// The reflections and coaster stay fixed as the lager and foam rise.
export function Mug({ ml, keg, frozen }: MugProps) {
  const { t } = useTranslation();
  const level = Math.min(1, ml / glassSize);
  const drop = (1 - level) * 59.3;
  return (
    <span className="lo-mug" aria-hidden="true" data-frozen={frozen}>
      <span className="lo-ring" />
      <span className="lo-crystal">
        <img src="/last-orders/glass.webp" alt="" draggable={false} />
        <span className="lo-liquid" style={{ opacity: ml ? 1 : 0 }}>
          <img
            className="lo-lager"
            src="/last-orders/lager.webp"
            alt=""
            style={{ clipPath: `inset(${14.1 + drop}% 0 0)` }}
            draggable={false}
          />
          <span className="lo-fizz" style={{ height: `${level * 58}%` }} />
          <img
            className="lo-foam"
            src="/last-orders/foam.webp"
            alt=""
            style={{ transform: `translateY(${drop}%)` }}
            draggable={false}
          />
        </span>
        {ml > glassSize && <Overflow />}
        {frozen && <Frost />}
      </span>
      {keg && <img className="lo-keg" src="/last-orders/keg.webp" alt="" draggable={false} />}
      <span className="lo-volume">{t("trainingLastOrders.ml", { ml })}</span>
    </span>
  );
}
