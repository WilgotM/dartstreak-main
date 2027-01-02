import { memo, useId } from "react";

// Each stretch of three holes has its own terrain, vegetation and water.
const stretches = [
  {
    tree: "oak",
    rough: "#95d174",
    edge: "#438859",
    lake: "#57c1ca",
    base: "#496748",
    leaves: "#478950",
  },
  {
    tree: "pine",
    rough: "#74b389",
    edge: "#236c54",
    lake: "#57acae",
    base: "#30594c",
    leaves: "#16614c",
  },
  {
    tree: "pine",
    rough: "#91cf78",
    edge: "#388859",
    lake: "#68d3cd",
    base: "#42684a",
    leaves: "#154936",
  },
  {
    tree: "rock",
    rough: "#a9ce84",
    edge: "#579779",
    lake: "#51badb",
    base: "#827964",
    leaves: "#425965",
  },
  {
    tree: "palm",
    rough: "#f4ce81",
    edge: "#d38e56",
    lake: "#58e0d1",
    base: "#9e5942",
    leaves: "#28745a",
  },
  {
    tree: "oak",
    rough: "#f3bb72",
    edge: "#ad6447",
    lake: "#f6a58c",
    base: "#633d4d",
    leaves: "#ba4b32",
  },
  {
    tree: "pine",
    rough: "#81bec4",
    edge: "#47688b",
    lake: "#80e5eb",
    base: "#314465",
    leaves: "#214860",
  },
] as const;
const grove = [
  [813, 206, 0.67],
  [775, 222, 0.92],
  [727, 244, 0.65],
  [660, 275, 1],
  [608, 291, 0.64],
  [1077, 235, 0.95],
  [1122, 268, 1.18],
  [1160, 293, 0.76],
  [545, 373, 0.66],
  [578, 402, 0.94],
  [610, 429, 0.56],
  [1074, 391, 0.73],
  [1033, 411, 0.97],
  [986, 433, 0.58],
  [894, 484, 0.69],
  [848, 510, 0.87],
  [804, 523, 0.5],
];
const lakes = [
  "M532 379Q495 340 603 308Q705 281 751 325T867 346Q975 329 1009 384Q1019 415 863 485Q772 527 694 483Z",
  "M551 393Q485 344 607 319Q692 301 732 281L1086 262Q1190 305 1055 358L872 444Q791 479 679 456Z",
  "M581 402Q506 330 636 323T817 325Q951 287 992 356Q1004 386 935 389Q861 398 843 466Q818 536 690 467Z",
];
const fairways = [
  "M649 449C579 414 686 387 721 353S675 286 805 228S1105 204 1101 274S960 307 896 349S895 438 783 456Q702 474 649 449",
  "M653 447C578 390 746 383 775 315S791 203 932 194S1119 260 1073 292S884 307 900 363S783 493 653 447",
  "M641 447C584 389 722 394 701 338S789 223 883 207S1112 211 1072 291S857 284 858 361S736 492 641 447",
];

export default memo(function Landscape({ hole }: { hole: number }) {
  const id = useId();
  const ref = (key: string) => "#" + id + key;
  const paint = (key: string) => "url(" + ref(key) + ")";
  const group = Math.floor((hole - 1) / 3);
  const variant = (hole - 1) % 3;
  const { tree, rough, edge, lake, base, leaves } = stretches[group];
  const sunset = group === 5;
  return (
    <>
      <defs>
        <linearGradient id={id + "land"} x2=".25" y2="1">
          <stop stopColor={rough} />
          <stop offset="1" stopColor={edge} />
        </linearGradient>
        <linearGradient id={id + "grass"} x2=".25" y2="1">
          <stop stopColor={sunset ? "#fee89a" : "#c4e785"} />
          <stop offset="1" stopColor={sunset ? "#9cbe68" : "#77c562"} />
        </linearGradient>
        <linearGradient id={id + "lake"} x2=".25" y2="1">
          <stop stopColor={lake} />
          <stop offset="1" stopColor={sunset ? "#835386" : "#23768b"} />
        </linearGradient>
        <linearGradient id={id + "leaves"} x2=".25" y2="1">
          <stop stopColor={sunset ? "#ffc04c" : "#69ac70"} />
          <stop offset="1" stopColor={leaves} />
        </linearGradient>
        <path
          id={id + "island"}
          d="M493 389Q460 333 550 292L815 178Q946 126 1049 189L1171 261Q1250 319 1154 372L860 521Q765 565 657 506Z"
        />
        <path id={id + "fairway"} d={fairways[variant]} />
        <clipPath id={id + "mowing"}>
          <use href={ref("fairway")} />
        </clipPath>
        <g id={id + "tree"}>
          <ellipse cx="22" rx="39" ry="9" fill="#143d32" opacity=".29" />
          {tree !== "rock" && (
            <path stroke="#574335" strokeWidth="9" d="M0 0V-64" />
          )}
          {tree === "pine" && (
            <>
              <path
                fill={paint("leaves")}
                d="M-32-21L-15-57H-24L-10-85H-16L0-127L18-84H11L26-53H18L33-21Q0-3-32-21"
              />
              <path
                fill="#123d35"
                opacity=".46"
                d="M0-127L18-84H11L26-53H18L33-21Q18-13 0-13Z"
              />
            </>
          )}
          {tree === "oak" && (
            <>
              <circle cy="-62" r="42" fill={paint("leaves")} />
              <circle cx="-13" cy="-74" r="25" fill="#ffffaf" opacity=".19" />
            </>
          )}
          {tree === "rock" && (
            <>
              <path d="M-42-5L-19-50L7-59L42-10L4 6Z" fill="#b9b8aa" />
              <path d="M7-59L42-10L4 6L-7-22Z" fill="#64737a" />
              <path d="M-19-50L7-59L-7-22L-42-5Z" fill="#e1dfc8" />
            </>
          )}
          {tree === "palm" && (
            <>
              <path
                d="M0-60Q6-80 17-92"
                stroke="#925c39"
                strokeWidth="10"
                fill="none"
              />
              <path
                fill={leaves}
                d="M15-90Q-35-109-43-54Q-20-81 15-83Q-6-67 3-37L21-84Q43-84 61-52Q65-96 15-90"
              />
              <path
                fill="#5aaf59"
                d="M15-90Q-17-133-53-98Q-25-103 15-85Q43-111 73-98Q51-125 15-90"
              />
            </>
          )}
        </g>
      </defs>
      <use href={ref("island")} y="29" fill="#263e35" />
      <use href={ref("island")} y="16" fill={base} />
      <use href={ref("island")} y="7" fill={edge} />
      <use href={ref("island")} fill={paint("land")} />
      <path
        fill={paint("lake")}
        stroke="#d1efd3"
        strokeWidth="4"
        d={lakes[variant]}
      />
      <path
        d="M564 365h35m12-21h53m-28 39h28m241-18h48"
        stroke="white"
        opacity=".56"
        strokeLinecap="round"
        strokeWidth="3"
      />
      <use href={ref("fairway")} fill={paint("grass")} />
      <path
        clipPath={paint("mowing")}
        d="M630 397L890 430M656 362L924 395M680 331L978 350M700 305L884 293"
        stroke="#559e55"
        opacity=".22"
        strokeWidth="18"
      />
      <ellipse cx="937" cy="258" rx="128" ry="51" fill="#6fb550" />
      <ellipse cx="937" cy="255" rx="126" ry="49" fill="#c6e983" />
      {[
        [765 + variant * 9, 285, -22],
        [1057, 323, -14],
        [1023 - variant * 12, 350, -20],
      ].map(([x, y, a]) => (
        <path
          key={x}
          transform={`translate(${x} ${y}) rotate(${a})`}
          fill="#ffe4ab"
          stroke="#689949"
          strokeWidth="4"
          d="M-38 0C-34-21 7-6 22-13S57 7 19 10S-35 22-38 0"
        />
      ))}
      {grove.map(([x, y, size], i) => {
        if ((i + variant) % 3 === 0 && group !== 1 && group !== 2) return null;
        const scale =
          size *
          (group === 1 ? 1.12 : 1) *
          (1 - (((i + 1) * variant) % 4) * 0.08);
        return (
          <use
            key={x}
            href={ref("tree")}
            transform={`translate(${x} ${y}) scale(${scale})`}
          />
        );
      })}
      {tree === "rock" && (
        <g transform="translate(665 265)">
          <ellipse rx="39" ry="13" fill="#19394455" />
          <path fill="#fff3db" d="M-26 0L-16-103H16L26 0Q0 11-26 0" />
          <path
            fill="#ef5944"
            d="M-20-69H20L22-45H-22ZM-25-103V-112H25V-103Z"
          />
          <path
            fill="#36424e"
            d="M-13-112V-136H13V-112ZM-22-136L0-152L22-136Z"
          />
          <path fill="#ffdb7d" d="M-9-115V-132H9V-115Z" />
        </g>
      )}
    </>
  );
});
