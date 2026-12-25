import { useSyncExternalStore } from "react";
import { ApiError } from "./api";

/** The server asks for it before the logins and the keys change */
let isAsking = false;
const listeners = new Set<() => void>();

export const passwordAgain = {
  /** Any answer can ask for it */
  notice(error: Error) {
    if (error instanceof ApiError && error.code === "PASSWORD_AGAIN")
      passwordAgain.set(true);
  },
  set(next: boolean) {
    isAsking = next;
    listeners.forEach((listener) => listener());
  },
  use: () =>
    useSyncExternalStore(
      (listener) => {
        listeners.add(listener);
        return () => void listeners.delete(listener);
      },
      () => isAsking
    ),
};
