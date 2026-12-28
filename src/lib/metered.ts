/** The price that follows what each use cost, where one credit is one cent. */
import i18n from "@/i18n";
import type { Metered } from "./types";

export const METER = ["rate", "times", "minimum", "step", "most"] as const;
type Name = (typeof METER)[number];
export type MeterDraft = Record<Name, string>;

const isMoney = (name: Name) => name !== "rate" && name !== "times";

export const money = (credits: number, currency: string): string =>
  new Intl.NumberFormat(i18n.language, {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
  }).format(credits / 100);

export const meterDraft = (rules: Metered): MeterDraft =>
  Object.fromEntries(
    METER.map((name) => [
      name,
      (isMoney(name)
        ? (rules[name] / 100).toFixed(2)
        : String(rules[name])
      ).replace(".", ","),
    ])
  ) as MeterDraft;

/** A rate can have more digits than money */
const decimal = (text: string): number | undefined => {
  const written = text.trim().replace(",", ".");
  return /^\d{1,7}(\.\d{1,6})?$/.test(written) ? Number(written) : undefined;
};

/** Null while something is wrong. ARTA.Credits checks it too. */
export function readMeter(draft: MeterDraft, currency: string): Metered | null {
  const next = { currency } as Metered;
  for (const name of METER) {
    const value = decimal(draft[name]);
    if (value === undefined) return null;
    next[name] = isMoney(name) ? Math.round(value * 100) : value;
  }
  const isRight =
    next.rate >= 0.01 &&
    next.times >= 1 &&
    next.times <= 1000 &&
    next.step >= 1 &&
    next.step <= 1000 &&
    next.most >= 1 &&
    next.most <= 1_000_000;
  return isRight ? next : null;
}

/** The same sum of ARTA.Credits, to see what it gives */
export function meteredPrice(rules: Metered, costUsd: number): number {
  const all = rules.minimum + costUsd * 100 * rules.rate * rules.times;
  // Without the dust of the sums, which would go up to the next step
  const steps = Math.ceil(Number((all / rules.step).toFixed(6)));
  return Math.min(steps * rules.step, rules.most);
}
