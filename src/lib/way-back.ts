import { router, usePathname } from "expo-router";
import { useEffect } from "react";

/** The pages opened since the login, the last one at the end */
let visited: string[] = [];

const PARENTS: [RegExp, (path: string) => string][] = [
  [/^\/apps\/[^/]+\/credits\/./, (path) => path.replace(/\/[^/]+$/, "")],
  [/^\/apps\/[^/]+\/companies\/./, (path) => path.replace(/\/[^/]+$/, "")],
  [/^\/people\/./, () => "/people"],
  [/^\/(apps\/.|alerts$|people$)/, () => "/"],
];

/** The page that each one is inside of. The first one is in none. */
export const parentOf = (path: string): string | null =>
  PARENTS.find(([inside]) => inside.test(path))?.[1](path) ?? null;

/** Remembers where people go, while they are logged in. */
export function useVisits() {
  const path = usePathname();
  useEffect(() => {
    if (visited.at(-1) === path) return;
    if (visited.at(-2) === path) visited.pop();
    else visited = [...visited.slice(-30), path];
  }, [path]);
  useEffect(() => () => void (visited = []), []);
}

export function goBackTo(parent: string) {
  if (visited.length > 1 && router.canGoBack()) router.back();
  else router.replace(parent as "/");
}

/**
 * Goes to the page that was open before, and to the list when this one was opened by its
 * address. It never leaves the app. Null in the first page.
 */
export function useWayBack(): (() => void) | null {
  const path = usePathname();
  const parent = parentOf(path);
  if (!parent) return null;
  return () => goBackTo(parent);
}
