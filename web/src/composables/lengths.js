/**
 * Sizes of elements as layouts store them (see Length.php): whole pixels as
 * numbers, other units as strings such as "50%" or "12.5rem". 0 has no unit.
 */

/** About how many pixels one of each unit is on a laptop screen, to keep a size roughly as it looks when its unit changes. */
const UNIT_PIXELS = { px: 1, "%": 12, rem: 16, em: 16, vw: 14.4, vh: 9, svh: 9, dvh: 9 };

export function parseLength(value) {
  if (typeof value === "number") return { number: value, unit: "px" };
  const match = /^(\d+(?:\.\d+)?)(px|%|rem|em|vw|vh|svh|dvh)$/.exec(value ?? "");
  return match ? { number: Number(match[1]), unit: match[2] } : { number: 0, unit: "px" };
}

/** The stored form of a number in a unit, within that unit's bounds. */
export function formatLength(number, unit, { min = 0, max = Infinity } = {}) {
  const bounded = Math.max(min, Math.min(max, number));
  if (unit === "px") return Math.round(bounded);
  const rounded = Math.round(bounded * 100) / 100;
  return rounded === 0 ? 0 : `${rounded}${unit}`;
}

/** A stored size in another unit, about as large as before. */
export function convertLength(value, unit, bounds) {
  const current = parseLength(value);
  if (current.unit === unit) return value;
  const number = (current.number * UNIT_PIXELS[current.unit]) / UNIT_PIXELS[unit];
  // Font units convert exactly; the others are estimates, so they get a tidy number.
  return formatLength(["rem", "em"].includes(unit) ? number : Math.round(number), unit, bounds);
}
