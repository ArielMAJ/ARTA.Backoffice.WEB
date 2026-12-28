import i18n from "../src/i18n";
import { NO_COUPON, readCoupon } from "../src/lib/coupons";
import {
  type OfferDraft,
  fromDraft,
  problemOf,
  readPrice,
  toDraft,
  withLimit,
  withPack,
  withPlan,
  price,
} from "../src/lib/offer";
import type { Offer } from "../src/lib/types";

const OFFER: Offer = {
  mode: "off",
  gateway: "stripe",
  currency: "BRL",
  plans: [
    {
      id: "free",
      name: "Grátis",
      prices: {},
      prices_usd: {},
      week: 0.15,
      session: 0.15,
      limits: { people: 1, records: 30 },
      referral_percent: 0,
      is_highlighted: false,
    },
    {
      id: "team",
      name: "Equipe",
      prices: { "1": 14900, "6": 74550 },
      prices_usd: { "1": 4900, "6": 24500 },
      week: 4,
      session: 1,
      limits: { people: 3, records: 2000 },
      referral_percent: 5,
      is_highlighted: true,
    },
  ],
  packs: [{ id: "small", price: 2000, price_usd: 700, credits: 2000 }],
  week_credits: 1500,
  trial_days: 7,
  invited_trial_days: 14,
  bonus_days: 30,
  bought_days: 365,
  referral_credits: 750,
  referral_wait_days: 7,
  most_referral_percent: 30,
  number: 3,
  is_ready: { stripe: true },
};
const { is_ready: _, ...SENT } = OFFER;

beforeAll(() => i18n.changeLanguage("pt-BR"));

const write = (
  draft: OfferDraft,
  plan: number,
  cell: string,
  text: string
) => ({
  ...draft,
  plans: draft.plans.map((one, index) =>
    index === plan ? { ...one, cells: { ...one.cells, [cell]: text } } : one
  ),
});

it("sends what it got when nothing changes, in every language", async () => {
  for (const language of ["en", "es", "pt-BR"]) {
    await i18n.changeLanguage(language);
    expect(fromDraft(toDraft(OFFER), OFFER)).toEqual(SENT);
    expect(problemOf(toDraft(OFFER))).toBeNull();
  }
  expect(toDraft(OFFER).plans[1].cells.six).toBe("745,5");
});

it("reads prices as people write them", () => {
  expect(["59", "59,90", "59.9", " 1500 ", "", "0"].map(readPrice)).toEqual([
    5900,
    5990,
    5990,
    150000,
    null,
    null,
  ]);
  // Less than one real can't be charged, and a dot of thousands would be cents
  for (const wrong of ["0,50", "1.745", "R$ 59", "-1", "1e3", "200000"]) {
    expect([wrong, readPrice(wrong)]).toEqual([wrong, undefined]);
  }
});

it("says why it can't be saved", () => {
  const draft = toDraft(OFFER);
  expect(problemOf(write(draft, 1, "limit.people", "three"))).toBe("fields");
  expect(problemOf(write(draft, 1, "limit.people", ""))).toBe("fields");
  expect(problemOf(write(draft, 1, "referral", "101"))).toBe("fields");
  expect(problemOf(write(draft, 1, "week", "0,15"))).toBeNull();
  expect(problemOf(write(draft, 0, "month", "10"))).toBe("oneFree");
  const general = { ...draft.general, bonus_days: "0" };
  expect(problemOf({ ...draft, general })).toBe("fields");
  const none = { ...draft, plans: [] };
  expect(problemOf(none)).toBeNull();
  expect(problemOf({ ...none, mode: "on" })).toBe("noPlans");
});

it("adds plans, limits and packs without repeating them", () => {
  const draft = toDraft(OFFER);
  const more = withPlan(draft, "Plano Essencial")!;
  expect(more.plans.at(-1)!.id).toBe("plano-essencial");
  expect(problemOf(more)).toBeNull();
  expect(withPlan(draft, "Team")).toBeNull();
  expect(withPlan(draft, "123")).toBeNull();
  const limited = withLimit(draft, "History days")!;
  expect(fromDraft(limited, OFFER).plans[0].limits.history_days).toBe(0);
  expect(withLimit(draft, "people")).toBeNull();
  // One that is still empty can't be saved
  expect(problemOf(withPack(withPack(draft)))).toBe("fields");
  const ids = withPack(withPack(draft)).packs.map(({ id }) => id);
  expect(new Set(ids).size).toBe(3);
});

it("takes away a limit from every plan", () => {
  const draft = { ...toDraft(OFFER), limits: ["people"] };
  expect(fromDraft(draft, OFFER).plans[1].limits).toEqual({ people: 3 });
});

it("reads a coupon", () => {
  const good = { ...NO_COUPON, code: " natal-20 ", percent: "20" };
  expect(readCoupon(good).coupon).toEqual({
    code: "NATAL-20",
    percent: 20,
    payments: 1,
    most_uses: null,
    is_first_only: true,
    ends_at: null,
  });
  const dated = readCoupon({ ...good, endsAt: "2027-01-31", payments: "" });
  expect(dated.coupon!.payments).toBeNull();
  expect(new Date(dated.coupon!.ends_at!).getDate()).toBe(31);
  expect(
    readCoupon({
      ...{ code: "a b", percent: "0", payments: "61", mostUses: "0" },
      ...{ endsAt: "2027-02-31", isFirstOnly: true },
    }).wrong
  ).toEqual(["code", "percent", "payments", "mostUses", "endsAt"]);
});

it("takes the prices in dollars only when all of them are there", () => {
  const whole = toDraft(OFFER);
  expect(whole.plans[1].cells.month_usd).toBe("49");
  expect(whole.packs[0].dollars).toBe("7");
  expect(problemOf(write(whole, 1, "month_usd", ""))).toBe("dollars");
  const packs = [{ ...whole.packs[0], dollars: "" }];
  expect(problemOf({ ...whole, packs })).toBe("dollars");
  // Without any of them everyone pays in reais, as before
  const none = write(write(whole, 1, "month_usd", ""), 1, "six_usd", "");
  expect(problemOf({ ...none, packs })).toBeNull();
  const sent = fromDraft({ ...none, packs }, OFFER);
  expect(sent.plans[1].prices_usd).toEqual({});
  expect(sent.packs[0].price_usd).toBeNull();
});

it("says which dollar it is", () => {
  expect(price(4900, "USD").replace(/\s/g, " ")).toBe("US$ 49");
  expect(price(4900).replace(/\s/g, " ")).toBe("R$ 49");
});
