import { type AccessDraft, accessDraft } from "./access";
import type { LoginMethod, Logins } from "./types";

/** What can be changed, as it is being written */
export type Draft = Pick<
  Logins,
  "name" | "url" | "methods" | "redirects" | "login_url"
> & { access?: AccessDraft };

/** Not ready in ARTA.SSO yet. When one is, it says so, and it appears by itself */
export const SOON: LoginMethod[] = ["google", "github", "apple"];

export const draftOf = ({
  name,
  url,
  methods,
  redirects,
  login_url,
  access,
}: Logins): Draft => ({
  name,
  url,
  methods,
  redirects,
  login_url,
  access: access && accessDraft(access),
});

/** Where the apps of ARTA receive who comes back from the login */
export const usualReturn = (url: string): string =>
  `${url.trim().replace(/\/+$/, "")}/login/arta`;

/** The first time that the ARTA login is turned on, it begins with the usual address */
export function withMethod(
  draft: Draft,
  method: LoginMethod,
  on: boolean
): Draft {
  const methods = draft.methods.filter((one) => one !== method);
  if (!on) return { ...draft, methods };
  const next = { ...draft, methods: [...methods, method] };
  if (method !== "arta" || draft.redirects.length) return next;
  const usual = usualReturn(draft.url);
  return {
    ...next,
    redirects: [usual],
    login_url: draft.login_url || usual,
  };
}
