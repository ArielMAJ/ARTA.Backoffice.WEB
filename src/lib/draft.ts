import { useState } from "react";
import { useSession } from "./me";

/** In this tab, so that it is still here after going to the ARTA account and back */
const drafts = {
  read<T>(key: string): T | null {
    try {
      return JSON.parse(sessionStorage.getItem(key) ?? "null");
    } catch {
      return null;
    }
  },
  save(key: string, value: unknown) {
    try {
      if (value === null) sessionStorage.removeItem(key);
      else sessionStorage.setItem(key, JSON.stringify(value));
    } catch {
      // The browser refuses storage, and it lasts until the page closes
    }
  },
};

const PLACE = "backoffice.draft.";

/** Who leaves takes them along, in a computer that others use too */
export function forgetDrafts() {
  try {
    Object.keys(sessionStorage)
      .filter((key) => key.startsWith(PLACE))
      .forEach((key) => sessionStorage.removeItem(key));
  } catch {
    // Without storage there are none
  }
}

/** What is being written, of this person, until it is the same as what is saved. */
export function useDraft<T>(name: string, saved: T): [T, (next: T) => void] {
  const me = useSession().data?.me?.id ?? "";
  const key = `${PLACE}${me}.${name}`;
  const [written, setWritten] = useState<T | null>(() => drafts.read<T>(key));
  const change = (next: T) => {
    const value = JSON.stringify(next) === JSON.stringify(saved) ? null : next;
    setWritten(value);
    drafts.save(key, value);
  };
  return [written ?? saved, change];
}
