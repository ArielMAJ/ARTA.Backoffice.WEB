import { readAmount } from "./numbers";
import type { Access } from "./types";

/** As it is being written: a limit is a text until it is a number */
export type AccessDraft = Omit<Access, "max_accounts" | "max_online"> & {
  max_accounts: string;
  max_online: string;
};

const text = (limit: number | null) => (limit === null ? "" : String(limit));

export const accessDraft = ({
  who_registers,
  who_enters,
  emails,
  max_accounts,
  max_online,
}: Access): AccessDraft => ({
  who_registers,
  who_enters,
  emails,
  max_accounts: text(max_accounts),
  max_online: text(max_online),
});

export const usesList = ({ who_registers, who_enters }: AccessDraft) =>
  who_registers === "list" || who_enters === "list";

/** What stops it from being saved, or nothing */
export function problemOf(
  access: AccessDraft
): "access.nobodyInvited" | "access.wrongLimit" | null {
  if (usesList(access) && !access.emails.length) return "access.nobodyInvited";
  const limits = [access.max_accounts, access.max_online].map(readAmount);
  return limits.includes(undefined) || limits[1] === 0
    ? "access.wrongLimit"
    : null;
}

export const accessOf = (draft: AccessDraft): Access => ({
  ...draft,
  max_accounts: readAmount(draft.max_accounts) ?? null,
  max_online: readAmount(draft.max_online) ?? null,
});

/** Of a text with one or many, separated in any way, also as `Ana <ana@example.com>`. */
export function emailsIn(written: string): {
  right: string[];
  wrong: string[];
} {
  const named = [...written.matchAll(/<([^<>\s]+@[^<>\s]+)>/g)].map(
    ([, email]) => email
  );
  const parts = named.length ? named : written.split(/[\s,;]+/).filter(Boolean);
  const isEmail = (part: string) =>
    part.length <= 255 &&
    /^[^\s@<>"]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(part);
  return {
    right: [
      ...new Set(parts.filter(isEmail).map((email) => email.toLowerCase())),
    ],
    wrong: parts.filter((part) => !isEmail(part)),
  };
}
