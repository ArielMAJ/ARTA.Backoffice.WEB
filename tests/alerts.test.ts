import { isSame, withPart } from "../src/lib/alerts";

const signups = {
  enabled: true,
  each_until: 20,
  batch: 10,
  batch_until: 100,
  later_batch: 25,
  stop_at: 200,
};
const spikes = {
  traffic: true,
  traffic_times: 5,
  traffic_minimum: 300,
  errors: true,
  errors_percent: 5,
  errors_minimum: 10,
  quiet_hours: 3,
};

it.each([
  ["each_until", 50, [50, 100, 200]],
  // The ones after it follow
  ["each_until", 300, [300, 300, 300]],
  ["batch_until", 10, [10, 10, 200]],
  // Zero is none at all
  ["stop_at", 0, [0, 0, 0]],
] as const)("%s in %i keeps the order", (part, account, expected) => {
  const next = withPart(signups, part, account);
  expect([next.each_until, next.batch_until, next.stop_at]).toEqual(expected);
  expect(next.batch).toBe(10);
});

it("only compares what can be changed", () => {
  const now = { to: "a@b.co", spikes, signups };
  expect(isSame({ signups, spikes }, now)).toBe(true);
  const other = { signups: { ...signups, batch: 5 }, spikes };
  expect(isSame(other, now)).toBe(false);
});
