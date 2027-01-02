import Landscape from "./Landscape";
import type { Stroke } from "./game";

// Points in the island illustration's coordinate system.
const positions = {
  2: [836, 293],
  3: [794, 332],
  4: [738, 387],
  7: [688, 428],
};
export default function Course({
  hole,
  score,
  miss,
}: {
  hole: number;
  score?: Stroke;
  miss?: number;
}) {
  const mirror = hole % 2 === 0;
  const pin = 943 + ((hole % 3) - 1) * 49;
  const [x, y] = score === 1 ? [pin, 253] : positions[score ?? 7];
  return (
    <svg className="golf-course" viewBox="450 75 785 510" aria-hidden>
      <g transform={mirror ? "translate(1685 0) scale(-1 1)" : undefined}>
        <Landscape hole={hole} />
        <g transform={`translate(${pin} 256)`}>
          <ellipse rx="15" ry="6" fill="#273c31" />
          <path d="M0 0l78 20" stroke="#639348" strokeWidth="5" opacity=".5" />
          <path d="M0 0V-135" stroke="white" strokeWidth="5" />
          <g className="golf-flag">
            <path d="M2-135L80-111L2-87Z" fill="#ff634a" />
            <text
              transform={mirror ? "translate(58 0) scale(-1 1)" : undefined}
              x="29"
              y="-103"
              textAnchor="middle"
              fill="white"
              fontSize="22"
              fontWeight="700"
            >
              {hole}
            </text>
          </g>
        </g>
        {score === 1 && (
          <g transform={`translate(${pin} 256)`}>
            {Array.from({ length: 12 }, (_, i) => (
              <g key={i} transform={`rotate(${i * 30})`}>
                <path
                  className="golf-spark"
                  d="M0 -34v-24"
                  stroke={i % 2 ? "white" : "#ffdc62"}
                  strokeWidth="7"
                  strokeLinecap="round"
                />
              </g>
            ))}
          </g>
        )}
        {!!miss && (
          <g key={miss} transform="translate(625 360)">
            <ellipse
              className="golf-ripple"
              rx="33"
              ry="14"
              fill="none"
              stroke="white"
              strokeWidth="4"
            />
          </g>
        )}
        <g
          className="golf-ball"
          style={{
            transform: `translate(${x}px,${y}px) scale(${score === 1 ? 0.44 : 1})`,
          }}
        >
          <ellipse cx="9" cy="12" rx="19" ry="6" fill="#16382255" />
          <circle r="14" fill="#ccd6d1" />
          <circle cx="-2" cy="-3" r="11" fill="white" />
        </g>
      </g>
    </svg>
  );
}
