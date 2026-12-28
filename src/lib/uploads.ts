/** What can be sent to the AI. The app has the same limits, and checks them. */
import type { Limits } from "./types";

export const LIMITS = [
  ["short_audio", 1, 120],
  ["longest_audio", 5, 120],
  ["photo_mb", 0.5, 4],
  ["files", 1, 4],
  ["mcp_daily", 10, 100_000],
] as const;

export type LimitName = keyof Limits;
export type Written = Record<LimitName, string>;
type Problem = { least: number; most: number } | "shortIsLonger";

const decimal = (text: string) => Number(text.trim().replace(",", ".") || NaN);

export const writtenOf = (limits: Limits): Written =>
  Object.fromEntries(
    LIMITS.map(([name]) => [name, String(limits[name])])
  ) as Written;

export const limitsOf = (written: Written): Limits =>
  Object.fromEntries(
    LIMITS.map(([name]) => [name, decimal(written[name])])
  ) as unknown as Limits;

/** What is wrong with each one. Empty when it can be saved. */
export function problemsOf(
  written: Written
): Partial<Record<LimitName, Problem>> {
  const values = limitsOf(written);
  const found: Partial<Record<LimitName, Problem>> = {};
  for (const [name, least, most] of LIMITS) {
    const value = values[name];
    const isWhole = name === "photo_mb" || Number.isInteger(value);
    if (!(value >= least && value <= most && isWhole)) {
      found[name] = { least, most };
    }
  }
  if (!found.short_audio && values.short_audio > values.longest_audio) {
    found.short_audio = "shortIsLonger";
  }
  return found;
}
