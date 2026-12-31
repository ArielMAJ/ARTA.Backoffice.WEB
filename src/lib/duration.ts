import { readAmount } from "./numbers";
import type { Duration } from "./types";

/** In minutes, and in the order that they are offered */
export const UNITS = { minutes: 1, hours: 60, days: 24 * 60 } as const;
export type Unit = keyof typeof UNITS;

/** As it is being written: a text until it is a number */
export interface Span {
  amount: string;
  unit: Unit;
}
export interface DurationDraft {
  idle: Span;
  longest: Span;
  one_login: boolean;
}

/** The limits of ARTA.SSO */
const SHORTEST = 5;
const LONGEST_IDLE = 90 * UNITS.days;
const LONGEST = 365 * UNITS.days;

/** In the biggest unit that says it without a fraction */
export function spanOf(minutes: number): { amount: number; unit: Unit } {
  const unit =
    (["days", "hours"] as const).find((one) => minutes % UNITS[one] === 0) ??
    "minutes";
  return { amount: minutes / UNITS[unit], unit };
}
const draftSpan = (minutes: number): Span => {
  const { amount, unit } = spanOf(minutes);
  return { amount: String(amount), unit };
};
const minutesOf = ({ amount, unit }: Span): number =>
  (readAmount(amount) ?? 0) * UNITS[unit];

export const durationDraft = ({
  idle_minutes,
  max_minutes,
  one_login,
}: Duration): DurationDraft => ({
  idle: draftSpan(idle_minutes),
  longest: draftSpan(max_minutes),
  one_login,
});

export const durationOf = ({
  idle,
  longest,
  one_login,
}: DurationDraft): Duration => ({
  idle_minutes: minutesOf(idle),
  max_minutes: minutesOf(longest),
  one_login,
});

/** What stops each one from being saved */
export function problemsOf(draft: DurationDraft): {
  idle?: "duration.wrongIdle";
  longest?: "duration.wrongLongest" | "duration.tooShort";
} {
  const { idle_minutes: idle, max_minutes: longest } = durationOf(draft);
  return {
    ...((idle < SHORTEST || idle > LONGEST_IDLE) && {
      idle: "duration.wrongIdle",
    }),
    ...(longest > LONGEST
      ? { longest: "duration.wrongLongest" }
      : longest < idle && { longest: "duration.tooShort" }),
  };
}

/** What the history keeps: before and after. Null when it isn't understood */
export function changeOf(detail: string): [Duration, Duration] | null {
  const read = (text = ""): Duration | null => {
    const found = /^(\d+) (\d+) ([01])$/.exec(text);
    return (
      found && {
        idle_minutes: Number(found[1]),
        max_minutes: Number(found[2]),
        one_login: found[3] === "1",
      }
    );
  };
  const [before, after] = detail.split(" > ").map(read);
  return before && after ? [before, after] : null;
}
