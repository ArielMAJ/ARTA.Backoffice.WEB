import i18n from "@/i18n";
import en from "@/i18n/locales/en/errors.json";

export const API_URL = (
  process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000"
).replace(/\/$/, "");

export class ApiError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    seconds = 0
  ) {
    super(sayError(code, seconds));
  }
}

/** The server says a code, and the text is here, in the language of the person. */
export function sayError(code: string, seconds = 0): string {
  const known = (code in en ? code : "UNEXPECTED") as "UNEXPECTED";
  return i18n.t(`errors:${known}`, {
    count: seconds > 90 ? Math.ceil(seconds / 60) : seconds,
    unit: i18n.t(seconds > 90 ? "common.minutes" : "common.seconds"),
  });
}

type Query = Record<string, string | number | boolean | null | undefined>;

export interface Request {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  query?: Query;
  /** Sent as JSON */
  body?: unknown;
}

export function urlOf(path: string, query: Query = {}): string {
  const search = new URLSearchParams();
  for (const [name, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      search.set(name, String(value));
    }
  }
  const text = search.toString();
  return `${API_URL}${path}${text ? `?${text}` : ""}`;
}

export async function call<T>(
  path: string,
  { method, query, body }: Request = {}
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(urlOf(path, query), {
      method: method ?? (body === undefined ? "GET" : "POST"),
      headers: body === undefined ? {} : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      // The login is in a cookie that this code can't read
      credentials: "include",
    });
  } catch {
    throw new ApiError("OFFLINE", 0);
  }
  if (response.ok) {
    return (response.status === 204 ? undefined : await response.json()) as T;
  }
  const error = (await response.json().catch(() => null))?.error;
  throw new ApiError(
    error?.code ?? "UNEXPECTED",
    response.status,
    error?.seconds
  );
}
