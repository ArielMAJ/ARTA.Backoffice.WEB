import type { Usage } from "./types";

export interface Total {
  name: string;
  uses: number;
  credits: number;
  cost: number;
}

function add(rows: Map<string, Total>, name: string, day: Usage["days"][0]) {
  const row = rows.get(name) ?? { name, uses: 0, credits: 0, cost: 0 };
  row.uses += day.uses;
  row.credits += day.credits;
  row.cost += day.cost_usd;
  rows.set(name, row);
}

/** The same uses, by day and by action. Days without any are there too */
export function sumUsage({ days }: Usage, all: string[]) {
  const byDay = new Map<string, Total>(
    all.map((name) => [name, { name, uses: 0, credits: 0, cost: 0 }])
  );
  const byAction = new Map<string, Total>();
  const total = new Map<string, Total>();
  for (const day of days) {
    if (!byDay.has(day.day)) continue;
    add(byDay, day.day, day);
    add(byAction, day.action, day);
    add(total, "", day);
  }
  return {
    byDay: [...byDay.values()],
    byAction: [...byAction.values()].sort((a, b) => b.credits - a.credits),
    total: total.get("") ?? { name: "", uses: 0, credits: 0, cost: 0 },
  };
}
