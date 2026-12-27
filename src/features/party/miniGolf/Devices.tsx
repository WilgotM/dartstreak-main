import { memo, type CSSProperties } from "react";
import { depth, type Course, type Feature } from "./courses";
import { devicePalette } from "./landscape";
import type { Play } from "./session";

function Flag({ course }: { course: Course }) {
  const {
    cup: { x, y },
    table,
  } = course;
  return (
    <g transform={`translate(${x} ${y})`}>
      <path
        d="M1 0 32 12"
        stroke={table ? "#0009" : course.world !== "sky" ? "#30133966" : "#31511366"}
        strokeWidth={4}
        strokeLinecap="round"
      />
      <path d="M0 0V-77" stroke="#1b274c66" strokeWidth="6" strokeLinecap="round" />
      <path d="M0 0V-78" stroke="#fffeda" strokeWidth="4" strokeLinecap="round" />
      <circle cy="-79" r="4.3" fill={table ? "#ffd14f" : "white"} />
      <g className="mg-flag">
        {table ? (
          <path
            d="M2-75H45V-48H2Z"
            fill="url(#mg-check)"
            stroke="#ffdf4d"
            strokeWidth="1"
          />
        ) : (
          <>
            <path d="M2-75 Q17-74 29-67 L50-61 Q36-60 26-55 L2-46Z" fill="#e4373f" />
            <path d="M2-75 Q17-74 29-67 L50-61 2-59Z" fill="#ff6c48" />
            <path d="M2-74 8-73 7-49 2-47Z" fill="#8e21364d" />
          </>
        )}
      </g>
    </g>
  );
}

function Device({ item: f, course }: { item: Feature; course: Course }) {
  const colour = devicePalette(course);
  const themed = course.world !== "neon";
  switch (f.kind) {
    case "vortex":
      return (
        <g transform={`scale(1 ${depth})`}>
          <circle r={f.radius + 6} fill="url(#mg-wind)" />
          <g className="mg-rotor">
            {[0, 1, 2].map((n) => (
              <path
                key={n}
                transform={`rotate(${120 * n})`}
                fill="none"
                stroke="#fdffb6"
                strokeWidth="1.9"
                strokeLinecap="round"
                opacity=".92"
                d="M38 0C37 31-4 45-18 17C-25 1-7-11-2 0"
              />
            ))}
          </g>
        </g>
      );
    case "bumper":
      return (
        <g transform={`scale(1 ${depth})`}>
          <circle
            cy="10"
            r="30"
            fill={themed ? colour.dark : "#07051b"}
            stroke={colour.star}
            strokeWidth="2"
          />
          <circle
            className="mg-bumper"
            cy="3"
            r="27"
            fill={themed ? colour.base : "#581049"}
            stroke={colour.star}
            strokeWidth="4"
          />
          <circle cy="-5" r="26" fill={colour.star} stroke="white" strokeWidth="1.8" />
          <circle cy="-5" r="22.2" fill="none" stroke="#fffc" strokeWidth="1.1" />
          <path
            transform="translate(0 -5)"
            d="M0 -19 5-6 19-5 8 4 11 17 0 10 -12 17 -8 3 -19-5 -5-6Z"
            fill="white"
          />
          <ellipse cx="-6" cy="-18" rx="10" ry="3" fill="#fff5" />
        </g>
      );
    case "spinner":
      return (
        <g transform={`scale(1 ${depth})`}>
          <circle
            r={f.radius}
            fill={themed ? colour.dark : "#28195c"}
            stroke={themed ? colour.rim : "#be7fff"}
            strokeWidth="2"
          />
          <circle
            r={f.radius - 3}
            stroke={themed ? colour.base : "#8a56d7"}
            strokeWidth="3"
            fill="url(#mg-turbine)"
          />
          <g className="mg-rotor">
            {[0, 1, 2].map((n) => (
              <path
                key={n}
                transform={`rotate(${120 * n})`}
                fill={themed ? colour.rim : "#d5a5ff"}
                stroke="#ffeaff"
                strokeWidth="1.2"
                d="M-5-9 -11-25 -5-33 10-31 16-24 6-7Z"
              />
            ))}
            <circle r="11" fill={themed ? colour.dark : "#180f36"} />
            <circle r="6.8" fill="#fff" />
          </g>
        </g>
      );
    case "sling":
      return (
        <g transform={`rotate(${(f.angle * 180) / Math.PI})`}>
          <path
            d={`M${-f.length / 2} 0 0 -18 ${f.length / 2} 0Z`}
            stroke={themed ? colour.star : "#ffb02c"}
            strokeWidth="1.5"
            fill={themed ? colour.star + "55" : "#e863304d"}
          />
          <rect
            x={-f.length / 2}
            y="-5"
            width={f.length}
            height="10"
            rx="4"
            fill={themed ? colour.star : "#f3712f"}
            stroke={themed ? colour.dark : "#491136"}
            strokeWidth="2"
          />
          <path
            d={`M${-f.length / 2} -1h${f.length}`}
            stroke={themed ? colour.rim : "#ffe14c"}
            strokeWidth="4"
            strokeDasharray="9 2"
          />
          {[-1, 1].map((side) => (
            <g key={side} transform={`translate(${(side * f.length) / 2} 0)`}>
              <circle
                r="7"
                stroke={themed ? colour.dark : "#201340"}
                strokeWidth="2"
                fill={themed ? colour.star : "#ff9945"}
              />
              <circle cy="-1" r="4.6" fill="#fff8b6" />
            </g>
          ))}
        </g>
      );
    case "belt":
      return (
        <g transform={`rotate(${(f.angle * 180) / Math.PI})`}>
          <rect
            x={-f.length / 2}
            y="-21"
            width={f.length}
            height="42"
            rx="3"
            fill={themed ? colour.dark : "#082444"}
            stroke={themed ? colour.base : "#06071f"}
            strokeWidth="4"
          />
          <rect
            x={-f.length / 2}
            y="-19"
            width={f.length}
            height="38"
            rx="2"
            fill={colour.rim + "25"}
            stroke={colour.rim}
            strokeWidth="1.4"
          />
          {[0, 1, 2, 3].map((n) => (
            <path
              className="mg-tread"
              key={n}
              style={{ animationDelay: n * 0.18 + "s" }}
              transform={`translate(${((n - 1.5) * f.length) / 4} 0)`}
              stroke={colour.rim}
              strokeWidth="3.1"
              fill="none"
              d="M-4-15 3 0-4 15"
            />
          ))}
        </g>
      );
    default:
      return null;
  }
}

export const Devices = memo(function Devices({
  course,
  play,
  speed,
}: {
  course: Course;
  play: Play | null;
  speed: number;
}) {
  const palette = devicePalette(course);
  const themed = course.world !== "neon";
  const wind = course.world !== "sky" ? palette.base : undefined;
  return (
    <svg className="mg-layer" aria-hidden="true">
      <defs>
        <pattern id="mg-check" width="18" height="18" patternUnits="userSpaceOnUse">
          <rect width="18" height="18" fill={themed ? palette.dark : "#181742"} />
          <path d="M0 0H9V9H0ZM9 9H18V18H9Z" fill="#fff351" />
        </pattern>
        <radialGradient id="mg-wind">
          <stop stopColor="#fdff6c" />
          <stop offset=".7" stopColor={wind ?? "#467a18"} stopOpacity=".78" />
          <stop offset="1" stopColor={wind ?? "#497512"} stopOpacity="0" />
        </radialGradient>
        <radialGradient id="mg-turbine">
          <stop stopColor={themed ? palette.dark : "#241452"} />
          <stop offset=".85" stopColor={themed ? palette.base : "#57348a"} />
          <stop offset="1" stopColor={themed ? palette.rim : "#bc8dfa"} />
        </radialGradient>
      </defs>
      {course.features.map((f, i) => {
        const impact = play?.flight.impacts.find((e) => e.feature === i);
        return (
          <g
            key={i}
            transform={`translate(${f.x} ${f.y})`}
            style={
              {
                "--glint": devicePalette(course).star,
                "--spin": i % 2 ? "normal" : "reverse",
              } as CSSProperties
            }
          >
            <Device item={f} course={course} />
            {impact && (
              <ellipse
                className="mg-impact"
                rx={34}
                ry={23}
                stroke="#fff"
                fill="none"
                strokeWidth={3}
                style={{ animationDelay: impact.at / speed + "ms" }}
              />
            )}
          </g>
        );
      })}
      <Flag course={course} />
    </svg>
  );
});
