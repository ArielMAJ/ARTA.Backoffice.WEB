/**
 * Online, the site and ARTA.Backoffice.API are both behind the login of Vercel, which can't
 * be asked in the background to another address. So the site only talks to its own, and
 * this passes it on. The API trusts the token that Vercel makes for each request here.
 */

const PREFIX = "/api";
const TIMEOUT_MS = 50_000;
/** Of the login of the backoffice. The one of Vercel stays here */
const OURS = /^(__Host-)?(session|begun)=/;
const SENT = ["accept", "content-type", "origin", "user-agent"];
const ANSWERED = [
  "cache-control",
  "content-security-policy",
  "content-type",
  "location",
  "referrer-policy",
  "retry-after",
  "x-content-type-options",
];

const problem = () =>
  Response.json(
    { error: { code: "UNEXPECTED" } },
    { status: 502, headers: { "Cache-Control": "no-store" } }
  );

function addressOf(asked: string): URL | null {
  const { pathname, search } = new URL(asked);
  if (!process.env.BACKOFFICE_API_URL || !pathname.startsWith(`${PREFIX}/`)) {
    return null;
  }
  const address = new URL(process.env.BACKOFFICE_API_URL);
  // Never put together as text: "//other.site" would go to another place
  address.pathname = pathname.slice(PREFIX.length);
  address.search = search;
  return address;
}

function headersOf({ headers }: Request): Headers {
  const sent = new Headers();
  for (const name of SENT) {
    const value = headers.get(name);
    if (value) sent.set(name, value);
  }
  const cookies = (headers.get("cookie") ?? "")
    .split(/; */)
    .filter((one) => OURS.test(one));
  if (cookies.length) sent.set("cookie", cookies.join("; "));
  // Vercel always replaces both, so nobody can write them
  sent.set("x-backoffice-visitor", headers.get("x-real-ip") ?? "");
  sent.set(
    "x-vercel-trusted-oidc-idp-token",
    headers.get("x-vercel-oidc-token") ?? ""
  );
  return sent;
}

/** The door of Vercel answered, and not the API, whose refusals are always JSON. */
const isRefusal = ({ status, headers }: Response) =>
  /^https:\/\/vercel\.com\//.test(headers.get("location") ?? "") ||
  ([401, 403].includes(status) &&
    !headers.get("content-type")?.includes("json"));

async function pass(request: Request): Promise<Response> {
  const address = addressOf(request.url);
  if (!address) return problem();
  let answer: Response;
  try {
    const hasBody = !["GET", "HEAD"].includes(request.method);
    answer = await fetch(address, {
      method: request.method,
      headers: headersOf(request),
      body: hasBody ? await request.arrayBuffer() : undefined,
      // The person follows it, and not this
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    console.error(`The API didn't answer: ${(error as Error).name}`);
    return problem();
  }
  if (isRefusal(answer)) {
    console.error(`Vercel didn't let this reach the API: ${answer.status}`);
    return problem();
  }
  const headers = new Headers();
  for (const name of ANSWERED) {
    const value = answer.headers.get(name);
    if (value) headers.set(name, value);
  }
  for (const cookie of answer.headers.getSetCookie()) {
    headers.append("set-cookie", cookie);
  }
  return new Response(answer.body, { status: answer.status, headers });
}

export const GET = pass;
export const POST = pass;
export const PUT = pass;
export const DELETE = pass;
