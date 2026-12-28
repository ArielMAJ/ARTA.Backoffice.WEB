/** What the page of a person says, and the way into the app as them. */

/** "Maria", of "Maria Souza" */
export const firstName = (name: string): string =>
  name.trim().split(/\s+/)[0] || name;

export const MINUTES = 30;
export const SHORTEST_REASON = 3;

/** Of something that already ended, in whole minutes */
export const minutesOf = (from: string, to: string): number =>
  Math.max(1, Math.round((Date.parse(to) - Date.parse(from)) / 60_000));

/** After the #, which never goes to a server nor to its log */
export const doorOf = (url: string, code: string): string =>
  `${url.replace(/\/+$/, "")}/visit#code=${encodeURIComponent(code)}`;
