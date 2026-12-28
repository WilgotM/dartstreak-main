import { isTV } from "@/tv";
import { useTranslation } from "react-i18next";
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Flag,
  Users,
  ChevronLeft,
  ChevronRight,
  Play,
} from "lucide-react";
import { adventure, tours, type Tour } from "./adventure";
import CourseImage from "./CourseImage";
import { choices, courseImage, cover, type Selection } from "./menu";
import "./tourMenu.css";

function coverImage(key: Selection) {
  return key === "adventure" ? adventure[0].name : tours[key][cover(key)].name;
}

interface Props {
  tour: Selection;
  preview: number;
  holes: boolean;
  showHoles: (value: boolean) => void;
  select: (key: Selection) => void;
  inspect: (index: number) => void;
  launch: () => void;
}

export default function TourMenu({
  tour,
  preview,
  holes,
  showHoles,
  select,
  inspect,
  launch,
}: Props) {
  const { t } = useTranslation();
  const courses = tour === "adventure" ? adventure : tours[tour];
  const course = courses[preview];
  const title = (key: Selection) =>
    key === "adventure"
      ? t("trainingMiniGolf3d.adventure")
      : t("trainingMiniGolf.world." + key);
  const name = (i: number) => t("trainingMiniGolf3d.course." + courses[i].name);
  const count = holes ? courses.length : choices.length;
  const index = holes ? preview : choices.indexOf(tour);
  const offset = (d: number) => (index + d + count) % count;
  const move = (d: number) => (holes ? inspect(offset(d)) : select(choices[offset(d)]));
  const start = t("trainingMiniGolf.setup.start");
  const category = holes
    ? t("trainingMiniGolf3d.browseHoles")
    : t("trainingMiniGolf.setup.world");

  if (!isTV)
    return (
      <section className="golf-picker golf-desktop">
        <CourseImage name={course.name} />
        <img
          className="golf-mark"
          alt={t("trainingMiniGolf3d.title")}
          src="/mini-golf-3d/logo.webp"
        />
        <nav
          className="golf-sidebar"
          aria-label={t("trainingMiniGolf.setup.world")}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
              e.preventDefault();
              inspect(
                (preview + (e.key === "ArrowLeft" ? -1 : 1) + courses.length) %
                  courses.length,
              );
            } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              const i = offset(e.key === "ArrowUp" ? -1 : 1);
              select(choices[i]);
              e.currentTarget.querySelectorAll("button")[i].focus({ preventScroll: true });
            }
          }}
        >
          {choices.map((key) => (
            <button
              type="button"
              key={key}
              data-choice={key}
              aria-pressed={tour === key}
              onClick={() => select(key)}
            >
              <span className="golf-thumb">
                <img alt="" src={courseImage(coverImage(key), true)} />
              </span>
              {title(key)}
            </button>
          ))}
        </nav>
        <div className="golf-copy">
          <p>
            <Flag size="1em" />
            {t("trainingMiniGolf.holes", { count: courses.length })}
            <Users size="1em" />
            {t("trainingMiniGolf3d.setup.count")}
          </p>
          <h1>{title(tour)}</h1>
          <div className="golf-switch">
            <button
              type="button"
              aria-label={t("trainingMiniGolf3d.previous")}
              onClick={() => inspect((preview + courses.length - 1) % courses.length)}
            >
              <ChevronLeft />
            </button>
            <span aria-live="polite">
              {preview + 1} / {courses.length} · {name(preview)} ·{" "}
              {t("trainingMiniGolf3d.par", { count: course.par })}
            </span>
            <button
              type="button"
              aria-label={t("trainingMiniGolf3d.next")}
              onClick={() => inspect((preview + 1) % courses.length)}
            >
              <ChevronRight />
            </button>
          </div>
          <button type="button" className="mg-go" onClick={launch}>
            <Play size="1em" fill="currentColor" />
            {start}
          </button>
        </div>
      </section>
    );

  return (
    <section className="golf-picker">
      <CourseImage name={course.name} />
      <img
        className="golf-mark"
        alt={t("trainingMiniGolf3d.title")}
        src="/mini-golf-3d/logo.webp"
      />
      <div className="golf-copy" aria-live="polite">
        <p>
          <Flag size="1em" />
          {t("trainingMiniGolf.holes", { count: courses.length })}
          <Users size="1em" />
          {t("trainingMiniGolf3d.setup.count")}
        </p>
        <h1>{title(tour)}</h1>
        <p>
          {tour === "adventure" && title(course.world as Tour) + " · "}
          {name(preview)} · {t("trainingMiniGolf3d.par", { count: course.par })}
        </p>
      </div>
      <div
        className="golf-track"
        role="group"
        aria-label={category}
        onKeyDown={(event) => {
          if (event.key === "ArrowUp" && !holes) {
            event.preventDefault();
            if (event.repeat) return;
            event.currentTarget
              .closest(".mg3")
              ?.querySelector<HTMLButtonElement>(".mg-tools button")
              ?.focus({ preventScroll: true });
          } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
            event.preventDefault();
            if (!event.repeat) showHoles(event.key === "ArrowDown");
          } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            move(event.key === "ArrowLeft" ? -1 : 1);
          } else if (event.key === "Enter" && event.repeat) event.preventDefault();
        }}
      >
        <div className="golf-position">
          {category} · {index + 1} / {count}
        </div>
        {[-2, -1, 0, 1, 2].map((d) => {
          const i = offset(d);
          const key = choices[i];
          const src = holes ? courses[i].name : coverImage(key);
          const label = holes ? name(i) : title(key);
          return (
            <button
              key={d}
              type="button"
              className={d === 0 ? "mg-go" : undefined}
              tabIndex={d === 0 ? 0 : -1}
              data-tv-autofocus={d === 0 ? "" : undefined}
              data-choice={holes ? src : key}
              aria-label={d === 0 ? label + " · " + start : label}
              onClick={() => (d === 0 ? launch() : move(d))}
            >
              <img alt="" src={courseImage(src, true)} />
              <strong>{label}</strong>
            </button>
          );
        })}
      </div>
      <div className="golf-keys">
        <span>
          <ArrowLeftRight />
          {category}
        </span>
        <span>
          {holes ? <ArrowUp /> : <ArrowDown />}
          {holes ? t("trainingMiniGolf.setup.world") : t("trainingMiniGolf3d.browseHoles")}
        </span>
        <span>
          <kbd>OK</kbd>
          {start}
        </span>
      </div>
    </section>
  );
}
