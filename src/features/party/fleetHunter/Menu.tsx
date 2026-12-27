import { useTranslation } from "react-i18next";
import { Logo } from "@/components/Logo";
import { levels, sizes, tolerance, type Options, type Ship } from "./fleet";
import { Contact, Hull, Sweep } from "./Ships";

// A separate demonstration layout. The real fleet is drawn only on launch.
const samples: Ship[] = [
  { x: 49, y: -74, angle: 1.04, kind: 1 },
  { x: -30, y: 55, angle: -0.13, kind: 2 },
  { x: 103, y: 76, angle: -2.57, kind: 3 },
  { x: -96, y: -42, angle: -0.82, kind: 1 },
  { x: 83, y: 6, angle: 1.16, kind: 2 },
  { x: -27, y: -114, angle: 2.66, kind: 3 },
  { x: -96, y: 89, angle: 0.21, kind: 1 },
].map((s, id) => ({ ...s, kind: s.kind as Ship["kind"], damage: 0, id, owner: 0 }));

function Preview({ size, level }: Options) {
  const { t } = useTranslation();
  return (
    <figure className="fh-preview">
      <svg viewBox="-180 -180 360 360" aria-hidden>
        <circle r="175" fill="#030f19" stroke="#041320" strokeWidth="4" />
        <g fill="none" stroke="#20546d">
          {[42.5, 85, 127.5].map((r) => (
            <circle key={r} r={r} />
          ))}
          {Array.from({ length: 12 }, (_, i) => (
            <path
              key={i}
              d="M0-42.5V-170"
              transform={`rotate(${i * 30})`}
              strokeWidth=".6"
              opacity=".8"
            />
          ))}
          <circle r="170" stroke="#309abb" strokeWidth="1.8" />
        </g>
        <Sweep preview />
        {samples.map((ship) => (
          <Contact
            key={ship.id}
            ship={ship}
            colour="#4ed0fc"
            level={level}
            preview
            visible={ship.id < size}
          />
        ))}
      </svg>
      <figcaption>
        {t("trainingFleetHunter.ships", { count: size })} <span>·</span>{" "}
        {t(`trainingFleetHunter.level.${level}`)}
      </figcaption>
    </figure>
  );
}

interface MenuProps {
  options: Options;
  onChange: (next: Options) => void;
  onDeploy: () => void;
}

export default function Menu({ options, onChange, onDeploy }: MenuProps) {
  const { t } = useTranslation();
  return (
    <section className="fh-menu">
      <div className="fh-intro">
        <h1>
          <img
            src="/fleet-hunter/logo.webp"
            alt={t("trainingFleetHunter.title")}
            draggable={false}
          />
        </h1>
        <Preview {...options} />
      </div>
      <div className="fh-choices">
        <h2 id="fh-size">{t("trainingFleetHunter.setup.size")}</h2>
        <div role="group" aria-labelledby="fh-size" className="fh-size">
          {sizes.map((size) => (
            <button
              key={size}
              type="button"
              aria-pressed={options.size === size}
              onClick={() => onChange({ ...options, size })}
            >
              <strong>{size}</strong> <span>{t("trainingFleetHunter.setup.each")}</span>
              <svg viewBox="-70 -11 140 22" aria-hidden>
                {Array.from({ length: size }, (_, i) => (
                  <g
                    key={i}
                    transform={`translate(${(i - (size - 1) / 2) * 20} 0) rotate(-90) scale(1.05 .7)`}
                  >
                    <Hull kind={1} />
                  </g>
                ))}
              </svg>
            </button>
          ))}
        </div>
        <h2 id="fh-level">{t("trainingFleetHunter.setup.accuracy")}</h2>
        <div role="group" aria-labelledby="fh-level" className="fh-level">
          {levels.map((level) => (
            <button
              key={level}
              type="button"
              aria-pressed={options.level === level}
              onClick={() => onChange({ ...options, level })}
            >
              <svg viewBox="-26 -26 52 52" aria-hidden>
                <circle
                  r={tolerance[level] || 7}
                  fill="none"
                  stroke="#ffcd65"
                  strokeWidth="1.75"
                  opacity={level === options.level ? 1 : 0.64}
                />
                <g transform="rotate(-16) scale(1.45 1)">
                  <Hull kind={1} />
                </g>
              </svg>
              <strong>{t(`trainingFleetHunter.level.${level}`)}</strong>{" "}
              <span>{t(`trainingFleetHunter.hint.${level}`)}</span>
            </button>
          ))}
        </div>
        <p>{t("trainingFleetHunter.setup.saved")}</p>
        <button className="fh-deploy" type="button" onClick={onDeploy}>
          {t("trainingFleetHunter.setup.deploy")}
        </button>
      </div>
      <div className="fh-brand">
        <Logo />
      </div>
    </section>
  );
}
