const drawings = {
  leagues: (
    <>
      <path d="M4 5 14 2l10 3v9c0 5-6 10-10 12C10 24 4 19 4 14Z" />
      <path d="m8 13 6-4 6 4m-11 5 5-3.4 5 3.4" />
    </>
  ),
  games: (
    <>
      <path d="M3 25 19 9m-3 3 .6-5L22 2l.6 4 4 .6-5 5-5.6.4ZM25 25l-8-8M11 11 8 8m4 4-.6-5L6 2l-.6 4-4 .6 5 5L12 12Z" />
    </>
  ),
  stats: (
    <>
      <path d="M3 22a12 12 0 0 1 16-17M8 22a7.5 7.5 0 0 1 7-11M24 10a12 12 0 0 1 1 12m-5 0a7 7 0 0 0 .4-7M14 18 24 5" />
      <circle cx="14" cy="18" r="2" fill="currentColor" />
    </>
  ),
  profile: (
    <>
      <path d="M22 5a12 12 0 1 0 3 5M5 22q9-10 18 0" />
      <circle cx="14" cy="11" r="4" />
    </>
  ),
};

export default function NavIcon({ name }: { name: keyof typeof drawings }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 28 28"
      width="26"
      height="26"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {drawings[name]}
    </svg>
  );
}
