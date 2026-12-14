/** Neon perspective grid "floor" fixed to the bottom of the viewport. */
export function RetroFloor() {
  const verticals = Array.from({ length: 41 }, (_, i) => i - 20);
  const horizontals = Array.from({ length: 14 }, (_, n) => 40 * (1 - 1 / (1 + n * n * 0.06)));
  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 bottom-0 -z-10 h-[40vh]">
      <div className="absolute inset-x-0 top-0 h-[3px] bg-hot-pink shadow-[0_0_22px_8px_rgb(255_43_214/0.7)]" />
      <svg className="h-full w-full" viewBox="0 0 100 40" preserveAspectRatio="none">
        <defs>
          <linearGradient id="floor-fade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2de2ff" stopOpacity="0.15" />
            <stop offset="1" stopColor="#2de2ff" stopOpacity="0.85" />
          </linearGradient>
        </defs>
        <g stroke="url(#floor-fade)" strokeWidth="1" vectorEffect="non-scaling-stroke" fill="none">
          {verticals.map((i) => (
            <line key={`v${i}`} x1={50 + i * 2.5} y1={0} x2={50 + i * 22} y2={40} vectorEffect="non-scaling-stroke" />
          ))}
          {horizontals.map((y, n) => (
            <line key={`h${n}`} x1={0} y1={y} x2={100} y2={y} vectorEffect="non-scaling-stroke" />
          ))}
        </g>
      </svg>
    </div>
  );
}
