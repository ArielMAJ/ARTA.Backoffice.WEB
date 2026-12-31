import { type AccessDraft, accessDraft } from "./access";
import { type DurationDraft, durationDraft } from "./duration";
import type { LoginMethod, Logins } from "./types";

/** What can be changed, as it is being written */
export type Draft = Pick<
  Logins,
  "name" | "url" | "methods" | "redirects" | "login_url"
> & { access?: AccessDraft; duration?: DurationDraft };

/** Not ready in ARTA.SSO yet. When one is, it says so, and it appears by itself */
export const SOON: LoginMethod[] = ["google", "github", "apple"];

/** The ones that leave the app, and come back to one of its addresses */
const LEAVES: LoginMethod[] = ["arta", "google", "apple"];
export const comesBack = (methods: LoginMethod[]) =>
  methods.some((one) => LEAVES.includes(one));

export const draftOf = ({
  name,
  url,
  methods,
  redirects,
  login_url,
  access,
  duration,
}: Logins): Draft => ({
  name,
  url,
  methods,
  redirects,
  login_url,
  access: access && accessDraft(access),
  duration: duration && durationDraft(duration),
});

/** Where the apps of ARTA receive who comes back from the login */
export const usualReturn = (url: string): string =>
  `${url.trim().replace(/\/+$/, "")}/login/arta`;

/** The first time that one of them is turned on, it begins with the usual address */
export function withMethod(
  draft: Draft,
  method: LoginMethod,
  on: boolean
): Draft {
  const methods = draft.methods.filter((one) => one !== method);
  if (!on) return { ...draft, methods };
  const next = { ...draft, methods: [...methods, method] };
  if (!LEAVES.includes(method) || draft.redirects.length) return next;
  const usual = usualReturn(draft.url);
  return {
    ...next,
    redirects: [usual],
    login_url: draft.login_url || (method === "arta" ? usual : ""),
  };
}
