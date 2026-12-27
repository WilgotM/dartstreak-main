import { useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, ChevronLeft, ChevronRight, RotateCcw, Shuffle, Zap } from "lucide-react";
import { Panel } from "./Panels";
import {
  finale as pinballCourse,
  type Course,
  type Difficulty,
  type Length,
} from "./courses";

import {
  defaultStage,
  finalChoices,
  green,
  greens,
  holesPerWorld,
  type Stage,
} from "./worlds";

function CourseMap({ course }: { course: Course }) {
  const xs = course.path.map((p) => p.x);
  const ys = course.path.map((p) => p.y);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  const width = Math.max(...xs) - left;
  const height = Math.max(...ys) - top;
  const scale = Math.min(68 / width, 25 / height);
  const points = course.path.map(({ x, y }) => [
    46 + (x - left - width / 2) * scale,
    27 + (y - top - height / 2) * scale,
  ]);
  const [x, y] = points[points.length - 1];
  const route = points.map((point) => point.join(",")).join(" ");
  return (
    <svg className="mg-course-map" viewBox="0 0 96 54" aria-hidden>
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <polyline
          points={route}
          stroke={course.table ? "#44317c" : "var(--edge,#308541)"}
          strokeWidth="21"
          transform="translate(0 3)"
        />
        <polyline
          points={route}
          stroke={course.table ? "#9060e4" : "var(--grass,#70c63c)"}
          strokeWidth="20"
        />
        <polyline
          points={route}
          stroke={course.table ? "#d5abff" : "var(--lane,#b3ea54)"}
          strokeWidth="11"
        />
      </g>
      <circle cx={points[0][0]} cy={points[0][1]} r="3.6" fill="white" stroke="#28643c" />
      <g transform={`translate(${x} ${y})`}>
        <ellipse rx="4" ry="2.5" fill="#163a32" />
        <path d="M0 0V-14" stroke="#19394f" strokeWidth="2" />
        <path d="M0 -15L11 -11L0 -7Z" fill="#ff4934" />
      </g>
    </svg>
  );
}

interface CoursePickerProps {
  difficulty: Difficulty;
  length: Length;
  tour: Stage[];
  onClose: () => void;
  onSave: (tour: Stage[]) => void;
}

export default function CoursePicker({
  difficulty,
  length,
  tour,
  onClose,
  onSave,
}: CoursePickerProps) {
  const { t } = useTranslation();
  const [stages, setStages] = useState(tour);
  const [page, setPage] = useState(0);
  const { world, order: draft, table } = stages[page];
  const courseNames = greens(world);
  const tables = finalChoices(world);
  const change = (patch: Partial<Stage>) =>
    setStages(stages.map((stage, i) => (i === page ? { ...stage, ...patch } : stage)));
  const choose = (slot: number, course: number) => {
    const next = [...draft];
    next[next.indexOf(course)] = next[slot];
    next[slot] = course;
    change({ order: next });
  };
  const shuffle = () => {
    const next = [...draft];
    for (let i = next.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [next[i], next[j]] = [next[j], next[i]];
    }
    change({ order: next });
  };
  const [slot, setSlot] = useState<number | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const previous = useRef<number | null>(null);
  const last = holesPerWorld - 1;
  const label = (index: number) =>
    index === last
      ? t("trainingMiniGolf.setup.finalHole")
      : t("trainingMiniGolf.setup.slot", { index: page * holesPerWorld + index + 1 });
  const name = (id: string | null) =>
    id ? t("trainingMiniGolf.course." + id) : t("trainingMiniGolf.setup.random");

  useLayoutEffect(() => {
    if (slot !== null)
      list.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();
    else if (previous.current !== null)
      list.current?.querySelectorAll("button")[previous.current]?.focus();
    previous.current = slot;
  }, [slot]);

  const options = slot === last ? [null, ...tables] : courseNames;
  return (
    <Panel
      className="mg-picker"
      title={slot === null ? t("trainingMiniGolf.setup.choose") : label(slot)}
      onClose={() => (slot === null ? onClose() : setSlot(null))}
    >
      {slot === null ? (
        <>
          <div
            className="mg-stops"
            role="group"
            aria-label={t("trainingMiniGolf.setup.route")}
          >
            {stages.slice(0, length / holesPerWorld).map((stage, i) => (
              <button
                type="button"
                key={stage.world}
                aria-pressed={page === i}
                onClick={() => setPage(i)}
              >
                <img alt="" src={`/mini-golf/${stage.world}.svg`} />
                <span>{t("trainingMiniGolf.world." + stage.world)}</span>
              </button>
            ))}
          </div>
          <div className="mg-course-list" key={world} ref={list} data-world={world}>
            {Array.from({ length: holesPerWorld }, (_, index) => (
              <button
                type="button"
                className="mg-course-row"
                key={index}
                onClick={() => setSlot(index)}
              >
                <span>{label(index)}</span>{" "}
                {index === last && !table ? (
                  <Zap className="mg-bolt" aria-hidden />
                ) : (
                  <CourseMap
                    course={
                      index === last && table
                        ? pinballCourse(table, difficulty, world)
                        : green(world, draft[index], difficulty)
                    }
                  />
                )}
                <strong>{name(index === last ? table : courseNames[draft[index]])}</strong>
                <ChevronRight size={20} aria-hidden />
              </button>
            ))}
          </div>
          <div className="mg-picker-actions">
            <button type="button" onClick={shuffle}>
              <Shuffle size={18} aria-hidden />
              {t("trainingMiniGolf.setup.shuffle")}
            </button>
            <button
              type="button"
              onClick={() => {
                change(defaultStage(world));
              }}
            >
              <RotateCcw size={16} aria-hidden />
              {t("trainingMiniGolf.setup.reset")}
            </button>
          </div>
          <button type="button" className="pill" onClick={() => onSave(stages)}>
            {t("trainingMiniGolf.setup.save")}
          </button>
        </>
      ) : (
        <>
          {slot !== last && <p>{t("trainingMiniGolf.setup.swap")}</p>}
          <div className="mg-course-list mg-course-grid" data-world={world} ref={list}>
            {options.map((id, index) => {
              const used = slot === last ? -1 : draft.slice(0, last).indexOf(index);
              const selected = slot === last ? table === id : slot === used;
              return (
                <button
                  type="button"
                  key={id ?? "random"}
                  aria-pressed={selected}
                  onClick={() => {
                    if (slot === last) change({ table: tables[index - 1] ?? null });
                    else choose(slot, index);
                    setSlot(null);
                  }}
                >
                  {selected ? (
                    <Check size={18} aria-hidden />
                  ) : (
                    used >= 0 && <span>{label(used)}</span>
                  )}
                  {slot !== last ? (
                    <CourseMap course={green(world, index, difficulty)} />
                  ) : index === 0 ? (
                    <Shuffle className="mg-bolt" aria-hidden />
                  ) : (
                    <CourseMap
                      course={pinballCourse(tables[index - 1], difficulty, world)}
                    />
                  )}{" "}
                  {name(id)}
                </button>
              );
            })}
          </div>
          <button type="button" className="mg-picker-back" onClick={() => setSlot(null)}>
            <ChevronLeft size={18} aria-hidden />
            {t("common.back")}
          </button>
        </>
      )}
    </Panel>
  );
}
