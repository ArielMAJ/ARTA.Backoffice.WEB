import {
  type DurationDraft,
  changeOf,
  durationDraft,
  durationOf,
  problemsOf,
  spanOf,
} from "../src/lib/duration";

const draft = (
  idle: [string, "minutes" | "hours" | "days"],
  longest: [string, "minutes" | "hours" | "days"]
): DurationDraft => ({
  idle: { amount: idle[0], unit: idle[1] },
  longest: { amount: longest[0], unit: longest[1] },
  one_login: true,
});

test("each time is in the biggest unit that says it whole", () => {
  expect([30, 60, 90, 480, 1440, 2160, 43200].map(spanOf)).toEqual([
    { amount: 30, unit: "minutes" },
    { amount: 1, unit: "hours" },
    { amount: 90, unit: "minutes" },
    { amount: 8, unit: "hours" },
    { amount: 1, unit: "days" },
    { amount: 36, unit: "hours" },
    { amount: 30, unit: "days" },
  ]);
});

test("opening and saving without a change says the same", () => {
  for (const one of [
    { idle_minutes: 30, max_minutes: 480, one_login: true },
    { idle_minutes: 43200, max_minutes: 129600, one_login: false },
    { idle_minutes: 7, max_minutes: 1441, one_login: false },
  ]) {
    expect(durationOf(durationDraft(one))).toEqual(one);
  }
});

test.each<[string, DurationDraft, object]>([
  ["fine", draft(["30", "days"], ["90", "days"]), {}],
  ["the same", draft(["8", "hours"], ["480", "minutes"]), {}],
  ["the limits", draft(["90", "days"], ["365", "days"]), {}],
  [
    "too little",
    draft(["4", "minutes"], ["8", "hours"]),
    { idle: "duration.wrongIdle" },
  ],
  [
    "too much without use",
    draft(["91", "days"], ["100", "days"]),
    { idle: "duration.wrongIdle" },
  ],
  [
    "more than a year",
    draft(["30", "days"], ["366", "days"]),
    { longest: "duration.wrongLongest" },
  ],
  [
    "a maximum that comes first",
    draft(["30", "days"], ["8", "hours"]),
    { longest: "duration.tooShort" },
  ],
  [
    "nothing",
    draft(["", "days"], ["", "days"]),
    { idle: "duration.wrongIdle" },
  ],
  [
    "a word",
    draft(["x", "days"], ["1", "days"]),
    { idle: "duration.wrongIdle" },
  ],
])("%s", (_, given, problems) => {
  expect(problemsOf(given)).toEqual(problems);
});

test("the history says what it was and what it is", () => {
  expect(changeOf("30 480 1 > 43200 129600 0")).toEqual([
    { idle_minutes: 30, max_minutes: 480, one_login: true },
    { idle_minutes: 43200, max_minutes: 129600, one_login: false },
  ]);
  for (const odd of ["", "30 480", "30 480 1 > ", "x > y"]) {
    expect(changeOf(odd)).toBeNull();
  }
});
