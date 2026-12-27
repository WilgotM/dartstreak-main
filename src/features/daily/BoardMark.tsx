import type { Multiplier } from "@/features/daily/useDailyRound";

const sectors = Array.from({ length: 20 }, (_, index) => index * 18);

/** Front view with the double and treble beds at regulation radii. */
export default function BoardMark({
  framed = false,
  multiplier = 1,
}: {
  framed?: boolean;
  multiplier?: Multiplier;
}) {
  return (
    <svg
      className="daily-board"
      viewBox="-110 -110 220 220"
      fill="none"
      aria-hidden="true"
    >
      {framed && (
        <path
          d="M-108-78v-16q0-14 14-14h16m156 0h16q14 0 14 14v16m0 156v16q0 14-14 14H78m-156 0h-16q-14 0-14-14V78"
          stroke="var(--mint)"
          strokeWidth="3"
          strokeLinecap="round"
        />
      )}
      <circle
        r="99"
        stroke="currentColor"
        strokeOpacity=".22"
        strokeWidth="1.5"
      />
      {sectors.map((angle, index) => (
        <g key={angle} transform={`rotate(${angle})`}>
          {index % 2 === 1 && (
            <path
              d="M0 0-13.3-84a85 85 0 0 1 26.6 0Z"
              fill="currentColor"
              fillOpacity=".095"
            />
          )}
          <path
            d="M-1.25-8 -13.3-84"
            stroke="currentColor"
            strokeOpacity=".36"
            strokeWidth="1.2"
          />
          <path
            d="M0-91v2"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeOpacity=".62"
          />
        </g>
      ))}
      <g stroke="currentColor" strokeOpacity=".46" strokeWidth="1.25">
        <circle r="85" />
        <circle r="81" />
        <circle r="53.5" />
        <circle r="49.5" />
      </g>
      <circle
        r="83"
        stroke="var(--mint)"
        strokeWidth="5"
        opacity={multiplier === 2 ? 1 : 0}
      />
      <circle
        r="51.5"
        stroke="var(--mint)"
        strokeWidth="5"
        opacity={multiplier === 3 ? 1 : 0}
      />
      <circle r="8" fill="var(--canvas)" stroke="var(--mint)" strokeWidth="2" />
      <circle r="3.3" fill="var(--mint)" />
    </svg>
  );
}
