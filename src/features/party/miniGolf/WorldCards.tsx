import { useState } from "react";
import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { worlds, type Length } from "./courses";
import { holesPerWorld, moveWorld, type Stage } from "./worlds";

export default function WorldCards({
  tour,
  length,
  onChange,
}: {
  tour: Stage[];
  length: Length;
  onChange: (tour: Stage[]) => void;
}) {
  const { t } = useTranslation();
  const [slot, setSlot] = useState(0);
  const count = length / holesPerWorld;
  return (
    <section className="mg-destinations">
      <div className="mg-route">
        <h2>
          {t(count === 1 ? "trainingMiniGolf.setup.world" : "trainingMiniGolf.setup.route")}
        </h2>
        {count > 1 && (
          <div role="group" aria-label={t("trainingMiniGolf.setup.route")}>
            {tour.slice(0, count).map(({ world }, i) => (
              <button
                type="button"
                key={i}
                aria-pressed={i === slot}
                aria-label={
                  t("trainingMiniGolf.setup.range", {
                    from: i * holesPerWorld + 1,
                    to: (i + 1) * holesPerWorld,
                  }) +
                  " · " +
                  t("trainingMiniGolf.world." + world)
                }
                onClick={() => setSlot(i)}
              >
                {i * holesPerWorld + 1}–{(i + 1) * holesPerWorld}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="mg-worlds">
        {worlds.map((world) => {
          const position = tour.findIndex((stage) => stage.world === world);
          const selected = position < count;
          return (
            <button
              type="button"
              key={world}
              data-world={world}
              aria-label={t("trainingMiniGolf.world." + world)}
              aria-pressed={selected}
              data-current={position === slot}
              onClick={() => {
                onChange(moveWorld(tour, world, slot));
                setSlot((slot + 1) % count);
              }}
            >
              <img alt="" src={`/mini-golf/${world}.svg`} draggable={false} />
              <strong>{t("trainingMiniGolf.world." + world)}</strong>
              {selected && (
                <span aria-hidden>
                  {count === 1 ? (
                    <Check size={18} strokeWidth={4} aria-hidden />
                  ) : (
                    position + 1
                  )}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
