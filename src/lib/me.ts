import { forgetDrafts } from "./draft";
import {
  type QueryClient,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { ApiError, call, urlOf } from "./api";
import type { Me } from "./types";

/** Who is logged in, or why nobody is */
type Session =
  | { me: Me }
  | {
      me: null;
      ended?: "elsewhere" | "expired";
      /** By their own choice, so they have finished what they were doing */
      left?: boolean;
    };

const KEY = ["me"];

const ended = (error: ApiError, wasIn: boolean): Session => ({
  me: null,
  ended:
    error.code === "REPLACED" ? "elsewhere" : wasIn ? "expired" : undefined,
});

export const useSession = () =>
  useQuery({
    queryKey: KEY,
    queryFn: async (): Promise<Session> => {
      try {
        return { me: await call<Me>("/me") };
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          return ended(error, false);
        }
        throw error;
      }
    },
    staleTime: Infinity,
  });

/** Any answer can say that the login ended. */
export function noticeEnd(client: QueryClient, error: Error) {
  if (!(error instanceof ApiError) || error.status !== 401) return;
  client.setQueryData<Session>(KEY, (now) =>
    now?.me === null ? now : ended(error, true)
  );
}

export function useLogOut() {
  const client = useQueryClient();
  return async () => {
    await call("/logout", { method: "POST" }).catch((error: ApiError) => {
      // Already out
      if (error.status !== 401) throw error;
    });
    forgetDrafts();
    client.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== "me" });
    client.setQueryData<Session>(KEY, { me: null, left: true });
  };
}

/** Leaves to the ARTA account, and comes back to this page. */
export const logIn = (page: string, again = false) =>
  window.location.assign(
    // With the password, also for who is still logged in there
    urlOf("/login", { return_to: page, again: again || undefined })
  );

export interface Problem {
  code: "LOGIN_FAILED" | "NOT_ADMIN";
  id: string;
}

/** What the API says when it sends someone back to the login page */
export function readProblem(hash: string): Problem | null {
  const said = new URLSearchParams(hash.replace(/^#/, ""));
  const code = said.get("problem");
  if (code !== "LOGIN_FAILED" && code !== "NOT_ADMIN") return null;
  return { code, id: said.get("id")?.slice(0, 80) ?? "" };
}
