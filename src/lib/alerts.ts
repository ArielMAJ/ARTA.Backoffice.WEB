import type { AlertRules, SignupRules } from "./types";

type Part = "each_until" | "batch_until" | "stop_at";
const PARTS: Part[] = ["each_until", "batch_until", "stop_at"];
/** The highest account that any of them can have */
export const LAST_ACCOUNT = 10_000;

/** Each part begins after the one before, so the others follow the one that changes. */
export function withPart(
  rules: SignupRules,
  part: Part,
  account: number
): SignupRules {
  const changed = PARTS.indexOf(part);
  const next = { ...rules, [part]: account };
  PARTS.forEach((one, index) => {
    if (index < changed) next[one] = Math.min(next[one], account);
    if (index > changed) next[one] = Math.max(next[one], account);
  });
  return next;
}

/** Only what can be changed, always in the same order, to compare and to send. */
export const rulesOf = ({ signups, spikes }: AlertRules): AlertRules => ({
  signups: {
    enabled: signups.enabled,
    each_until: signups.each_until,
    batch: signups.batch,
    batch_until: signups.batch_until,
    later_batch: signups.later_batch,
    stop_at: signups.stop_at,
  },
  spikes: {
    traffic: spikes.traffic,
    traffic_times: spikes.traffic_times,
    traffic_minimum: spikes.traffic_minimum,
    errors: spikes.errors,
    errors_percent: spikes.errors_percent,
    errors_minimum: spikes.errors_minimum,
    quiet_hours: spikes.quiet_hours,
  },
});

export const isSame = (one: AlertRules, other: AlertRules) =>
  JSON.stringify(rulesOf(one)) === JSON.stringify(rulesOf(other));
