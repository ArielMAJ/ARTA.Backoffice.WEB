import i18n from "@/i18n";

/** What the AI costs is charged in dollars, and is usually less than a cent */
export const cost = (value: number): string =>
  value.toLocaleString(i18n.language, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: value && value < 1 ? 4 : 2,
  });

export const number = (value: number): string =>
  value.toLocaleString(i18n.language);

/** An empty field is for "the usual one", or for no limit. Undefined when it is wrong */
export function readAmount(text: string): number | null | undefined {
  const written = text.trim();
  if (!written) return null;
  if (!/^\d{1,7}$/.test(written)) return undefined;
  const amount = Number(written);
  return amount <= 1_000_000 ? amount : undefined;
}
