import { GET, POST } from "../api/proxy";

const SITE = "https://backoffice.test";
const API = "https://api.test";

const ask = (path: string, headers = {}, init: RequestInit = {}) =>
  new Request(`${SITE}${path}`, {
    ...init,
    headers: {
      "x-real-ip": "203.0.113.7",
      "x-vercel-oidc-token": "a-token",
      ...headers,
    },
  });

describe("what the site asks goes to the API", () => {
  const sent = jest.fn<Promise<Response>, [URL, RequestInit]>();
  const before = global.fetch;

  beforeEach(() => {
    process.env.BACKOFFICE_API_URL = API;
    global.fetch = sent as unknown as typeof fetch;
    sent.mockReset().mockResolvedValue(Response.json({ id: "ada" }));
    jest.spyOn(console, "error").mockImplementation(() => undefined);
  });
  afterAll(() => {
    global.fetch = before;
    delete process.env.BACKOFFICE_API_URL;
  });

  const last = () => {
    const [address, init] = sent.mock.calls[0];
    return {
      address: String(address),
      headers: new Headers(init.headers),
      init,
    };
  };

  test("with its path, its question and the token of Vercel", async () => {
    const answer = await GET(ask("/api/apps?name=a%20b"));
    expect(await answer.json()).toEqual({ id: "ada" });
    expect(last().address).toBe(`${API}/apps?name=a%20b`);
    expect(last().headers.get("x-vercel-trusted-oidc-idp-token")).toBe(
      "a-token"
    );
    expect(last().headers.get("x-backoffice-visitor")).toBe("203.0.113.7");
  });

  test("only with the cookies of the backoffice", async () => {
    const cookie = "_vercel_jwt=v; __Host-session=s; other=o; __Host-begun=b";
    await GET(ask("/api/me", { cookie, "x-backoffice-visitor": "1.1.1.1" }));
    expect(last().headers.get("cookie")).toBe(
      "__Host-session=s; __Host-begun=b"
    );
    expect(last().headers.get("x-backoffice-visitor")).toBe("203.0.113.7");
  });

  test("never to another place", async () => {
    for (const path of [
      "/api//evil.test/a",
      "/api/@evil.test",
      "/api/..//evil.test",
    ]) {
      sent.mockClear();
      await GET(ask(path));
      for (const [address] of sent.mock.calls) {
        expect(new URL(String(address)).origin).toBe(API);
      }
    }
    sent.mockClear();
    expect((await GET(ask("/other"))).status).toBe(502);
    expect(sent).not.toHaveBeenCalled();
  });

  test("with what was written, and who wrote it", async () => {
    const body = JSON.stringify({ limits: false });
    const headers = { origin: SITE, "content-type": "application/json" };
    await POST(ask("/api/alerts", headers, { method: "POST", body }));
    expect(last().init.method).toBe("POST");
    expect(Buffer.from(last().init.body as ArrayBuffer).toString()).toBe(body);
    expect(last().headers.get("origin")).toBe(SITE);
  });

  test("and comes back with each cookie and where to go", async () => {
    const headers = new Headers({ location: "https://login.test/a" });
    headers.append("set-cookie", "a=1; Path=/");
    headers.append("set-cookie", "b=2; Path=/");
    sent.mockResolvedValue(new Response(null, { status: 303, headers }));
    const answer = await GET(ask("/api/login"));
    expect(answer.status).toBe(303);
    expect(answer.headers.get("location")).toBe("https://login.test/a");
    expect(answer.headers.getSetCookie()).toEqual([
      "a=1; Path=/",
      "b=2; Path=/",
    ]);
  });

  test("a login that ended is told as it is, and one of Vercel isn't", async () => {
    sent.mockResolvedValue(
      Response.json({ error: { code: "NOT_LOGGED_IN" } }, { status: 401 })
    );
    expect((await GET(ask("/api/me"))).status).toBe(401);
    sent.mockResolvedValue(
      new Response("<html>", {
        status: 401,
        headers: { "content-type": "text/html" },
      })
    );
    expect((await GET(ask("/api/me"))).status).toBe(502);
    sent.mockResolvedValue(
      new Response(null, {
        status: 302,
        headers: { location: "https://vercel.com/sso-api?url=x" },
      })
    );
    expect((await GET(ask("/api/me"))).status).toBe(502);
  });

  test("an answer without a body, and none at all", async () => {
    sent.mockResolvedValue(new Response(null, { status: 204 }));
    expect(
      (await POST(ask("/api/logout", {}, { method: "POST" }))).status
    ).toBe(204);
    sent.mockRejectedValue(new TypeError("fetch failed"));
    const answer = await GET(ask("/api/me"));
    expect(answer.status).toBe(502);
    expect(await answer.json()).toEqual({ error: { code: "UNEXPECTED" } });
  });
});
