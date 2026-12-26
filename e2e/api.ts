import type { Page, Route } from "@playwright/test";

const API = "http://localhost:3000";
const ANA = { id: 7, name: "Ana", email: "ana@example.com" };
const DAY = "2026-12-25T15:00:00Z";
const off = {
  rollout: "everyone",
  percentage: 0,
  users: [],
  excluded_users: [],
};

/** Answers what ARTA.Backoffice.API does, and remembers what was changed. */
export class FakeApi {
  isIn = true;
  /** What every answer is, instead of the usual one */
  broken: { status: number; code: string } | null = null;
  unavailable: string[] = [];
  sent: { method: string; path: string; body: unknown }[] = [];
  keys = [{ id: 1, created_by: "arta:ada", created_at: DAY }];
  features = [
    {
      key: "emails",
      enabled: false,
      ...off,
      changed_by: "Ada",
      changed_at: DAY,
    },
  ];
  rules = {
    starting_credits: 30,
    allowance: 0,
    allowance_period: "day",
    owner_daily_limit: null as number | null,
    project_daily_limit: null as number | null,
    prices: { photo: 2, text: 1 },
  };
  credits = 12;
  extra: string[] = [];
  services = ["credits", "flags", "logins"];
  logins = {
    name: "Gestão",
    url: "https://gestao.test",
    is_active: true,
    methods: ["password"],
    ready: ["password", "arta"],
    redirects: [] as string[],
    login_url: "",
    accounts: 12,
    online: 3,
    access: {
      who_registers: "everyone",
      who_enters: "everyone",
      emails: [] as string[],
      max_accounts: null as number | null,
      max_online: null as number | null,
    } as unknown,
  };
  /** The password was written long ago */
  isOld = false;
  alerts = { signups: true, limits: true };
  changes = [{ what: "created", detail: "", by: "Ada Admin", at: DAY }];

  constructor(private page: Page) {}

  start = () => this.page.route(`${API}/**`, this.answer);

  private answer = async (route: Route) => {
    const request = route.request();
    const headers = {
      "Access-Control-Allow-Origin": "http://localhost:5173",
      "Access-Control-Allow-Credentials": "true",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE",
    };
    const method = request.method();
    if (method === "OPTIONS") return route.fulfill({ status: 204, headers });
    const path = new URL(request.url()).pathname;
    const body = request.postDataJSON();
    if (method !== "GET") this.sent.push({ method, path, body });
    const [status, json] = this.broken
      ? [this.broken.status, { error: { code: this.broken.code } }]
      : !this.isIn
        ? [401, { error: { code: "NOT_LOGGED_IN" } }]
        : this.reply(method, path, body);
    return route.fulfill({ status, headers, ...(json ? { json } : {}) });
  };

  private reply(method: string, path: string, body: any): [number, unknown?] {
    const isDeep =
      method !== "GET" && (path === "/apps" || /logins|keys/.test(path));
    if (this.isOld && isDeep)
      return [403, { error: { code: "PASSWORD_AGAIN" } }];
    const project = { in_settings: false, keys: this.keys };
    switch (`${method} ${path}`) {
      case "GET /me":
        return [200, { id: "ada", name: "Ada Admin", sso_url: "http://sso" }];
      case "POST /logout":
        this.isIn = false;
        return [204];
      case "GET /apps":
        return [
          200,
          {
            services: this.services,
            unavailable: this.unavailable,
            apps: ["gestao", ...this.extra].map((id) => ({
              id,
              logins: id === "gestao" ? { ...project, ...this.logins } : null,
              credits: this.unavailable.includes("credits")
                ? null
                : { ...project, owners: 1, used_today: 3 },
              flags: { ...project, flags: 1, on: 0 },
            })),
          },
        ];
      case "POST /apps":
        this.extra.push(body.id);
        return [
          201,
          Object.fromEntries(
            body.services.map((one: string) => [one, `${one}_first`])
          ),
        ];
      case "POST /apps/gestao/credits/keys":
        this.keys = [...this.keys, { ...this.keys[0], id: 2 }];
        return [201, { id: 2, key: "credits_second" }];
      case "POST /apps/gestao/credits/keys/1/revoke":
        this.keys = this.keys.filter(({ id }) => id !== 1);
        return [204];
      case "PUT /apps/gestao/logins":
        if (!body.url.startsWith("https://")) {
          return [422, { error: { code: "WRONG_ADDRESS" } }];
        }
        this.logins = { ...this.logins, ...body };
        this.changes = [
          {
            what: "methods",
            detail: "password, arta",
            by: "Ada Admin",
            at: DAY,
          },
          ...this.changes,
        ];
        return [204];
      case "PUT /apps/gestao/logins/active":
        this.logins = { ...this.logins, ...body };
        return [204];
      case "GET /apps/gestao/logins/changes":
        return [200, this.changes];
      case "GET /alerts":
        return [200, this.alerts];
      case "PUT /alerts":
        this.alerts = { ...this.alerts, ...body };
        return [200, this.alerts];
      case "GET /apps/gestao/flags":
        return [200, this.features];
      case "PUT /apps/gestao/flags/emails":
        this.features = [{ ...this.features[0], ...body }];
        return [200, this.features[0]];
      case "DELETE /apps/gestao/flags/emails":
        this.features = [];
        return [204];
      case "GET /apps/gestao/flags/emails/changes":
        return [200, this.features];
      case "GET /apps/gestao/credits/rules":
        return [200, { ...this.rules, defaults: this.rules, used_today: 3 }];
      case "PUT /apps/gestao/credits/rules":
        this.rules = body;
        return [200, body];
      case "GET /apps/gestao/credits/usage": {
        const day = new Date().toLocaleDateString("en-CA", {
          timeZone: "America/Sao_Paulo",
        });
        const use = {
          day,
          action: "photo",
          uses: 4,
          credits: 8,
          cost_usd: 0.01,
        };
        return [200, { days: [use], without_cost: 1 }];
      }
      case "POST /apps/gestao/credits/owners/search": {
        const ana = {
          id: "7",
          credits: this.credits,
          used: 8,
          last_used_at: DAY,
          account: ANA,
        };
        const company = { ...ana, id: "c-1", credits: 1, account: null };
        const isFound = (one: { id: string; account: typeof ANA | null }) =>
          one.id.includes(body.search) ||
          !!one.account?.email.includes(body.search);
        return [200, [ana, company].filter(isFound)];
      }
      case "GET /apps/gestao/credits/owners/7":
        return [
          200,
          {
            id: "7",
            account: ANA,
            credits: this.credits,
            allowance: 0,
            allowance_left: 0,
            used_today: 3,
            unlimited: false,
            own_rules: { allowance: null, daily_limit: null, unlimited: false },
            history: [
              {
                id: 1,
                amount: -1,
                allowance: 1,
                reason: "use",
                action: "photo",
                created_at: DAY,
              },
            ],
          },
        ];
      case "POST /apps/gestao/credits/owners/7/gifts":
        if (this.credits + body.amount < 0) {
          return [409, { error: { code: "CONFLICT" } }];
        }
        this.credits += body.amount;
        return [204];
    }
    return [404, { error: { code: "NOT_FOUND" } }];
  }
}
