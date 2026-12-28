import i18n from "@/i18n";
import { readAmount } from "./numbers";
import type { Offer, OfferPlan } from "./types";

/** What is written in the form. All of it is text until it is saved */
export interface OfferDraft {
  mode: Offer["mode"];
  /** The version that is being changed, so that nobody undoes what another one did */
  number: number;
  plans: { id: string; cells: Record<string, string> }[];
  limits: string[];
  highlighted: string;
  general: Record<GeneralName, string>;
  packs: { id: string; price: string; dollars: string; credits: string }[];
}

export const GENERAL = [
  "week_credits",
  "trial_days",
  "invited_trial_days",
  "bonus_days",
  "bought_days",
  "referral_credits",
  "referral_wait_days",
  "most_referral_percent",
] as const;
export type GeneralName = (typeof GENERAL)[number];
/** The most of each one, as ARTA.Billing wants it */
const MOST: Record<GeneralName, number> = {
  week_credits: 1_000_000,
  trial_days: 60,
  invited_trial_days: 60,
  bonus_days: 366,
  bought_days: 1830,
  referral_credits: 1_000_000,
  referral_wait_days: 60,
  most_referral_percent: 100,
};
const LEAST: Partial<Record<GeneralName, number>> = {
  bonus_days: 1,
  bought_days: 1,
};

/** What isn't a limit of the app. The others have the name that the app gave them */
export const FIXED = [
  "name",
  "month",
  "month_usd",
  "six",
  "six_usd",
  "week",
  "session",
] as const;
/** The cells that are a price, which can be empty */
export const isPrice = (cell: string): boolean =>
  ["month", "month_usd", "six", "six_usd"].includes(cell);
export const REFERRAL = "referral";
const limitCell = (key: string) => `limit.${key}`;
export const cellsOf = ({ limits }: Pick<OfferDraft, "limits">): string[] => [
  ...FIXED,
  ...limits.map(limitCell),
  REFERRAL,
];
export const limitOf = (cell: string): string | null =>
  cell.startsWith("limit.") ? cell.slice(6) : null;

const decimal = (value: number): string =>
  value.toLocaleString(i18n.language, {
    useGrouping: false,
    maximumFractionDigits: 2,
  });
const moneyOf = (cents?: number): string => (cents ? decimal(cents / 100) : "");

/** "59", "59,90" or "59.90". Undefined when it isn't a number */
export function readDecimal(text: string): number | undefined {
  const written = text.trim().replace(",", ".");
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(written)) return undefined;
  return Number(written);
}
/** In cents. Null when it is empty, and undefined when it can't be charged */
export function readPrice(text: string): number | null | undefined {
  if (!text.trim()) return null;
  const value = readDecimal(text);
  const cents = value === undefined ? undefined : Math.round(value * 100);
  if (cents === 0) return null;
  return cents !== undefined && cents >= 100 && cents <= 10_000_000
    ? cents
    : undefined;
}

/** "US$" and not only "$", which many countries write for their own */
export const price = (cents: number, currency = "BRL"): string =>
  currency === "USD"
    ? written(cents, currency).replace(/(US)?\$/, "US$$")
    : written(cents, currency);
const written = (cents: number, currency: string): string =>
  (cents / 100).toLocaleString(i18n.language, {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    maximumFractionDigits: cents % 100 ? 2 : 0,
    minimumFractionDigits: cents % 100 ? 2 : 0,
  });

const cellsIn = (
  plan: OfferPlan,
  limits: string[]
): Record<string, string> => ({
  name: plan.name,
  month: moneyOf(plan.prices["1"]),
  month_usd: moneyOf(plan.prices_usd?.["1"]),
  six: moneyOf(plan.prices["6"]),
  six_usd: moneyOf(plan.prices_usd?.["6"]),
  week: decimal(plan.week),
  session: decimal(plan.session),
  ...Object.fromEntries(
    limits.map((key) => [limitCell(key), String(plan.limits[key] ?? 0)])
  ),
  [REFERRAL]: String(plan.referral_percent),
});

export function toDraft(offer: Offer): OfferDraft {
  const limits = [
    ...new Set(offer.plans.flatMap(({ limits }) => Object.keys(limits))),
  ];
  return {
    mode: offer.mode,
    number: offer.number,
    limits,
    highlighted: offer.plans.find((plan) => plan.is_highlighted)?.id ?? "",
    plans: offer.plans.map((plan) => ({
      id: plan.id,
      cells: cellsIn(plan, limits),
    })),
    general: Object.fromEntries(
      GENERAL.map((name) => [name, String(offer[name])])
    ) as OfferDraft["general"],
    packs: offer.packs.map(({ id, price, price_usd, credits }) => ({
      id,
      price: moneyOf(price),
      dollars: moneyOf(price_usd ?? undefined),
      credits: String(credits),
    })),
  };
}

const isWhole = (text: string, most: number, least = 0): boolean => {
  const amount = readAmount(text);
  return typeof amount === "number" && amount <= most && amount >= least;
};

/** Whether what is written in a cell can be saved. */
export function isCellWrong(cell: string, text: string): boolean {
  if (cell === "name") return !text.trim() || text.trim().length > 40;
  if (isPrice(cell)) return readPrice(text) === undefined;
  if (cell === "week" || cell === "session") {
    const times = readDecimal(text);
    return times === undefined || times > 1000;
  }
  return !isWhole(text, cell === REFERRAL ? 100 : 1_000_000);
}
export const isGeneralWrong = (name: GeneralName, text: string): boolean =>
  !isWhole(text, MOST[name], LEAST[name]);
export const isPackWrong = (pack: OfferDraft["packs"][number]) => ({
  price: !readPrice(pack.price),
  dollars: readPrice(pack.dollars) === undefined,
  credits: !isWhole(pack.credits, 1_000_000, 1),
});

export type Problem = "fields" | "oneFree" | "noPlans" | "dollars";

/** With only some of the prices in dollars, everyone would pay in reais */
function hasSomeDollars({ plans, packs }: OfferDraft): boolean {
  const pairs = [
    ...plans.flatMap(({ cells }) => [
      [cells.month, cells.month_usd],
      [cells.six, cells.six_usd],
    ]),
    ...packs.map(({ price, dollars }) => [price, dollars]),
  ].map((pair) => pair.map((text) => !!readPrice(text ?? "")));
  return (
    pairs.some(([, dollars]) => dollars) &&
    pairs.some(([reais, dollars]) => reais !== dollars)
  );
}

/** Why it can't be saved, or null. */
export function problemOf(draft: OfferDraft): Problem | null {
  const cells = cellsOf(draft);
  const isWrong =
    draft.plans.some((plan) =>
      cells.some((cell) => isCellWrong(cell, plan.cells[cell] ?? ""))
    ) ||
    GENERAL.some((name) => isGeneralWrong(name, draft.general[name])) ||
    draft.packs.some((pack) => Object.values(isPackWrong(pack)).includes(true));
  if (isWrong) return "fields";
  if (!draft.plans.length) return draft.mode === "off" ? null : "noPlans";
  const free = draft.plans.filter(
    ({ cells }) => !readPrice(cells.month) && !readPrice(cells.six)
  );
  if (free.length !== 1) return "oneFree";
  return hasSomeDollars(draft) ? "dollars" : null;
}

/** What is sent. Only for a draft without problems */
export function fromDraft(
  draft: OfferDraft,
  { gateway, currency }: Offer
): Omit<Offer, "is_ready"> {
  const whole = (text: string) => readAmount(text) ?? 0;
  return {
    mode: draft.mode,
    number: draft.number,
    gateway,
    currency,
    plans: draft.plans.map(({ id, cells }) => {
      const pricesOf = (month: string, six: string) => {
        const [one, all] = [readPrice(month ?? ""), readPrice(six ?? "")];
        return { ...(one && { 1: one }), ...(all && { 6: all }) };
      };
      return {
        id,
        name: cells.name.trim(),
        prices: pricesOf(cells.month, cells.six),
        prices_usd: pricesOf(cells.month_usd, cells.six_usd),
        week: readDecimal(cells.week) ?? 0,
        session: readDecimal(cells.session) ?? 0,
        limits: Object.fromEntries(
          draft.limits.map((key) => [key, whole(cells[limitCell(key)])])
        ),
        referral_percent: whole(cells[REFERRAL]),
        is_highlighted: id === draft.highlighted,
      };
    }),
    packs: draft.packs.map(({ id, price, dollars, credits }) => ({
      id,
      price: readPrice(price)!,
      price_usd: readPrice(dollars) ?? null,
      credits: whole(credits),
    })),
    ...(Object.fromEntries(
      GENERAL.map((name) => [name, whole(draft.general[name])])
    ) as Record<GeneralName, number>),
  };
}

const slug = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^[^a-z]+|-+$/g, "")
    .slice(0, 40);

/** Null when the name can't be one, or is already there */
export function withPlan(draft: OfferDraft, name: string): OfferDraft | null {
  const id = slug(name);
  if (!id || draft.plans.some((plan) => plan.id === id)) return null;
  const last = draft.plans.at(-1)?.cells ?? {
    month: "",
    month_usd: "",
    six: "",
    six_usd: "",
    week: "0",
    session: "0",
    [REFERRAL]: "0",
    ...Object.fromEntries(draft.limits.map((key) => [limitCell(key), "0"])),
  };
  const cells = { ...last, name: name.trim() };
  return { ...draft, plans: [...draft.plans, { id, cells }] };
}

export function withLimit(draft: OfferDraft, name: string): OfferDraft | null {
  const key = slug(name).replace(/-/g, "_");
  if (!key || draft.limits.includes(key)) return null;
  return {
    ...draft,
    limits: [...draft.limits, key],
    plans: draft.plans.map((plan) => ({
      ...plan,
      cells: { ...plan.cells, [limitCell(key)]: "0" },
    })),
  };
}

export function withPack(draft: OfferDraft): OfferDraft {
  const used = new Set(draft.packs.map(({ id }) => id));
  let number = 1;
  while (used.has(`pack-${number}`)) number += 1;
  const pack = { id: `pack-${number}`, price: "", dollars: "", credits: "" };
  return { ...draft, packs: [...draft.packs, pack] };
}
