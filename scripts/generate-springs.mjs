/**
 * Sample damped-spring curves into CSS linear() easings (same technique
 * Motion's generate-css-easing uses: simulate the spring, sample ~24 stops).
 * Output feeds --ease-spring-pop / --ease-spring-soft in src/app/globals.css.
 * The free Motion MCP (opencode.json) gates generate-css-easing behind
 * Motion+, so this script is the reproducible fallback.
 */
function springCurve({ zeta, omega, durationMs, steps = 24 }) {
  const wd = omega * Math.sqrt(1 - zeta * zeta);
  const stops = [];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * (durationMs / 1000);
    const x = 1 - Math.exp(-zeta * omega * t) * (Math.cos(wd * t) + (zeta / Math.sqrt(1 - zeta * zeta)) * Math.sin(wd * t));
    const pct = ((i / steps) * 100).toFixed(1).replace(/\.0$/, "");
    stops.push(`${x.toFixed(4)} ${pct}%`);
  }
  // Force exact endpoints.
  stops[0] = "0 0%";
  stops[steps] = "1 100%";
  const overshoot = Math.max(...stops.map((s) => parseFloat(s)));
  return { css: `linear(${stops.join(", ")})`, overshoot };
}

const pop = springCurve({ zeta: 0.42, omega: 16, durationMs: 700 });
console.log(`--ease-spring-pop (700ms, overshoot ${(pop.overshoot - 1).toFixed(3)}):`);
console.log(pop.css);
console.log("");
const soft = springCurve({ zeta: 0.52, omega: 13, durationMs: 600 });
console.log(`--ease-spring-soft (600ms, overshoot ${(soft.overshoot - 1).toFixed(3)}):`);
console.log(soft.css);
