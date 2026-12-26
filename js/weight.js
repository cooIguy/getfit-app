import { round1, todayISO } from "./nutrition.js";

export function sortedWeights(weights) {
  return [...weights].sort((a, b) => a.date.localeCompare(b.date));
}

export function upsertWeight(weights, date, kg) {
  const next = weights.filter((entry) => entry.date !== date);
  next.push({ date, kg: Number(kg) });
  return sortedWeights(next);
}

export function weightTrend(weights) {
  const points = sortedWeights(weights);
  if (!points.length) return { points, change: 0, latest: null };
  const latest = points[points.length - 1];
  const first = points[0];
  return {
    points,
    latest,
    change: round1(latest.kg - first.kg),
  };
}

export function chartSvg(weights, width = 320, height = 160) {
  const points = sortedWeights(weights);
  if (points.length === 0) {
    return "";
  }

  const pad = { l: 34, r: 12, t: 16, b: 28 };
  const values = points.map((point) => point.kg);
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const span = max - min;
  min -= span * 0.15;
  max += span * 0.15;

  const innerW = width - pad.l - pad.r;
  const innerH = height - pad.t - pad.b;
  const xAt = (index) => pad.l + (points.length === 1 ? innerW / 2 : (index / (points.length - 1)) * innerW);
  const yAt = (kg) => pad.t + ((max - kg) / (max - min)) * innerH;

  const line = points.map((point, index) => `${index === 0 ? "M" : "L"} ${xAt(index).toFixed(1)} ${yAt(point.kg).toFixed(1)}`).join(" ");
  const dots = points
    .map((point, index) => `<circle cx="${xAt(index).toFixed(1)}" cy="${yAt(point.kg).toFixed(1)}" r="3.5"></circle>`)
    .join("");

  const firstLabel = points[0].date.slice(5);
  const lastLabel = points[points.length - 1].date.slice(5);

  return `
    <svg viewBox="0 0 ${width} ${height}" class="chart" role="img" aria-label="Weight trend">
      <line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${height - pad.b}" class="axis"></line>
      <line x1="${pad.l}" y1="${height - pad.b}" x2="${width - pad.r}" y2="${height - pad.b}" class="axis"></line>
      <text x="4" y="${yAt(max).toFixed(1)}" class="axis-label">${max.toFixed(1)}</text>
      <text x="4" y="${yAt(min).toFixed(1)}" class="axis-label">${min.toFixed(1)}</text>
      <path d="${line}" class="trend"></path>
      ${dots}
      <text x="${pad.l}" y="${height - 8}" class="axis-label">${firstLabel}</text>
      <text x="${width - pad.r}" y="${height - 8}" text-anchor="end" class="axis-label">${lastLabel}</text>
    </svg>
  `;
}

export function defaultWeightDate() {
  return todayISO();
}
