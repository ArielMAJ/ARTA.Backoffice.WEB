import i18n from "../src/i18n";
import { sayError } from "../src/lib/api";
import { lastDays } from "../src/lib/dates";
import { readProblem } from "../src/lib/me";
import { cost, readAmount } from "../src/lib/numbers";
import { sumUsage } from "../src/lib/usage";
import { parentOf } from "../src/lib/way-back";

jest.mock("expo-router", () => ({}));

it("reads amounts, where empty is the usual one", () => {
  expect(["", " 12 ", "1000000", "1000001", "-1", "1.5", "1e3"].map(readAmount))
    // prettier-ignore
    .toEqual([null, 12, 1000000, undefined, undefined, undefined, undefined]);
});

it("shows small costs with more digits", async () => {
  await i18n.changeLanguage("en");
  expect([0, 0.0012, 12.5].map(cost)).toEqual(["$0.00", "$0.0012", "$12.50"]);
});

it("knows the days of Brazil, also after midnight in London", () => {
  const now = new Date("2026-03-01T01:30:00Z");
  expect(lastDays(3, now)).toEqual(["2026-02-26", "2026-02-27", "2026-02-28"]);
});

it("adds what was used by day and by action", () => {
  const day = (day: string, action: string, uses: number) => ({
    ...{ day, action, uses },
    credits: uses * 2,
    cost_usd: uses / 100,
  });
  const { byDay, byAction, total } = sumUsage(
    {
      days: [
        day("2026-12-24", "text", 1),
        day("2026-12-25", "text", 2),
        day("2026-12-25", "photo", 5),
        // Before the days that are shown
        day("2026-12-01", "photo", 9),
      ],
      without_cost: 0,
    },
    ["2026-12-23", "2026-12-24", "2026-12-25"]
  );
  expect(byDay.map(({ uses }) => uses)).toEqual([0, 1, 7]);
  expect(byAction.map(({ name, uses }) => [name, uses])).toEqual([
    ["photo", 5],
    ["text", 3],
  ]);
  expect([total.uses, total.credits]).toEqual([8, 16]);
});

it("reads only the problems that the API can say", () => {
  expect(readProblem("#problem=NOT_ADMIN&id=ab%2Dc")).toEqual({
    code: "NOT_ADMIN",
    id: "ab-c",
  });
  for (const hash of ["", "#", "#problem=toString", "#id=5"]) {
    expect(readProblem(hash)).toBeNull();
  }
});

it("knows where each page goes back to", () => {
  expect(parentOf("/")).toBeNull();
  expect(parentOf("/apps/gestao/credits")).toBe("/");
  expect(parentOf("/apps/gestao/credits/7")).toBe("/apps/gestao/credits");
});

it("never shows a code to people", () => {
  expect(sayError("SOMETHING_NEW")).toBe(sayError("UNEXPECTED"));
  expect(sayError("TOO_MANY_REQUESTS", 120)).toContain("2 minutes");
});
