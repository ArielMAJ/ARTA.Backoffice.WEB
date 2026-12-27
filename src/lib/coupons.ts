import { readAmount } from "./numbers";
import type { CouponIn } from "./types";

export interface CouponDraft {
  code: string;
  percent: string;
  /** Empty for all of them, as the ones after */
  payments: string;
  mostUses: string;
  endsAt: string;
  isFirstOnly: boolean;
}

export const NO_COUPON: CouponDraft = {
  code: "",
  percent: "",
  payments: "1",
  mostUses: "",
  endsAt: "",
  isFirstOnly: true,
};

/** Until the end of that day, where the person is. Undefined when there is no such day */
function readEnd(text: string): string | null | undefined {
  const day = text.trim();
  if (!day) return null;
  const [, year, month, date] = day.match(/^(\d{4})-(\d{2})-(\d{2})$/) ?? [];
  if (!year) return undefined;
  const end = new Date(
    Number(year),
    Number(month) - 1,
    Number(date),
    23,
    59,
    59
  );
  return end.getMonth() === Number(month) - 1 ? end.toISOString() : undefined;
}

/** What is sent, or null with the names of what is wrong. */
export function readCoupon(draft: CouponDraft): {
  coupon: CouponIn | null;
  wrong: (keyof CouponDraft)[];
} {
  const code = draft.code.trim().toUpperCase();
  const [percent, payments, most_uses] = [
    readAmount(draft.percent),
    readAmount(draft.payments),
    readAmount(draft.mostUses),
  ];
  const ends_at = readEnd(draft.endsAt);
  const isIn = (value: number | null | undefined, most: number) =>
    value === null || (value !== undefined && value >= 1 && value <= most);
  const checks: [keyof CouponDraft, boolean][] = [
    ["code", /^[A-Z0-9-]{3,24}$/.test(code)],
    ["percent", percent !== null && isIn(percent, 100)],
    ["payments", isIn(payments, 60)],
    ["mostUses", isIn(most_uses, 100_000)],
    ["endsAt", ends_at !== undefined],
  ];
  const wrong = checks.filter(([, isRight]) => !isRight).map(([name]) => name);
  if (wrong.length) return { coupon: null, wrong };
  return {
    wrong,
    coupon: {
      code,
      percent: percent!,
      payments: payments!,
      most_uses: most_uses!,
      is_first_only: draft.isFirstOnly,
      ends_at: ends_at!,
    },
  };
}
