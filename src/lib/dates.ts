import i18n from "@/i18n";

const pad = (value: number) => String(value).padStart(2, "0");

/** As the services write days, which are the ones of Brasília */
export function lastDays(count: number, now = new Date()): string[] {
  const today = now.toLocaleDateString("en-CA", {
    timeZone: "America/Sao_Paulo",
  });
  const [year, month, day] = today.split("-").map(Number);
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1, day - count + 1 + index));
    return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
  });
}

/** "13/12", or "12/13" in English. At noon, so that no time zone makes it another day */
export const shortDay = (day: string): string =>
  new Date(`${day}T12:00:00`).toLocaleDateString(i18n.language, {
    day: "2-digit",
    month: "2-digit",
  });

export const dateAndTime = (iso: string): string =>
  new Date(iso).toLocaleString(i18n.language, {
    dateStyle: "short",
    timeStyle: "short",
  });

export const shortDate = (iso: string): string =>
  new Date(iso).toLocaleDateString(i18n.language);
