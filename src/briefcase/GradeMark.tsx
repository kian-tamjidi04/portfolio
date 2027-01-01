/** Each character as pen strokes, 60 tall, and how much room it takes across. */
const STROKES: Record<string, { width: number; d: string }> = {
  '0': { width: 36, d: 'M20 6C9 8 3 24 5 38C7 52 20 54 27 42C34 29 33 9 22 5C18 4 15 7 14 10' },
  '1': { width: 23, d: 'M4 22C10 17 15 11 18 5C17 20 14 38 12 53' },
  '2': { width: 34, d: 'M5 16C8 3 26 2 25 16C24 29 12 42 3 52C12 48 21 51 32 49' },
  '3': { width: 32, d: 'M6 12C12 3 27 3 26 14C25 23 17 26 12 27C22 26 30 32 27 42C24 54 9 55 4 46' },
  '4': { width: 34, d: 'M14 6C11 17 8 26 4 34C13 35 22 33 31 30M25 16C23 29 21 42 20 55' },
  '5': { width: 32, d: 'M28 6C21 7 15 7 10 7C9 14 8 20 7 26C17 20 29 26 27 38C25 52 10 56 3 48' },
  '6': { width: 31, d: 'M25 5C13 12 4 27 5 41C6 54 22 55 26 43C29 31 14 27 6 38' },
  '7': { width: 32, d: 'M4 10C13 10 22 9 31 6C25 20 17 37 12 54M9 31C16 30 22 29 27 27' },
  '8': { width: 33, d: 'M27 12C22 2 8 5 8 15C9 26 28 29 27 42C25 55 6 55 5 43C5 31 26 25 27 12' },
  '9': { width: 32, d: 'M26 14C22 3 7 6 6 19C5 31 20 32 25 20C26 17 27 12 27 9C27 24 24 41 18 54' },
  '%': { width: 37, d: 'M10 12C4 12 2 24 8 25C15 25 17 12 10 12M30 8C22 24 13 40 5 54M27 37C21 38 20 51 26 51C33 50 34 37 27 37' },
};

/** How far each character leans and drops, so that no two of the same look alike. */
const WOBBLE = [
  { turn: -3, drop: 1 },
  { turn: 4, drop: -1 },
  { turn: -1, drop: 2 },
  { turn: 3, drop: 0 },
];

/** How large it is drawn, next to the strokes' own size. */
const SCALE = 0.74;

/** A grade such as "70%", as a teacher would write it: in red pen, underlined. */
export function GradeMark({ grade }: { grade: string }) {
  const characters = [...grade].filter((c) => c in STROKES);
  const starts = characters.map((_, i) =>
    characters.slice(0, i).reduce((sum, c) => sum + STROKES[c].width, 0),
  );
  const width = characters.reduce((sum, c) => sum + STROKES[c].width, 0);
  return (
    <svg
      className="folder-grade"
      role="img"
      aria-label={`Grade achieved: ${grade}`}
      width={(width + 12) * SCALE}
      height={72 * SCALE}
      viewBox={`-6 0 ${width + 12} 72`}
    >
      {characters.map((c, i) => {
        const { turn, drop } = WOBBLE[i % WOBBLE.length];
        return (
          <path
            key={i}
            d={STROKES[c].d}
            transform={`translate(${starts[i]} ${drop}) rotate(${turn} ${STROKES[c].width / 2} 30)`}
          />
        );
      })}
      {/* Filled and not stroked, so that it thins out at one end */}
      <path
        className="folder-grade-line"
        d="M-3 70C30 65 68 62 101 61C103 62 103 65 101 66C68 67 30 69 -3 71Z"
        transform={`scale(${width / 100} 1)`}
      />
    </svg>
  );
}
