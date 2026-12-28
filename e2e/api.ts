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
  services = ["credits", "flags", "logins", "billing"];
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
  offer = {
    mode: "off",
    gateway: "stripe",
    currency: "BRL",
    plans: [
      { id: "free", name: "Free", prices: {}, people: 1 },
      { id: "team", name: "Team", prices: { 1: 14900, 6: 74500 }, people: 3 },
    ].map(({ people, ...plan }) => ({
      ...plan,
      week: 1,
      session: 1,
      limits: { people },
      referral_percent: 0,
      is_highlighted: false,
    })),
    packs: [],
    week_credits: 1500,
    trial_days: 7,
    invited_trial_days: 14,
    bonus_days: 30,
    bought_days: 365,
    referral_credits: 750,
    referral_wait_days: 7,
    most_referral_percent: 30,
    number: 1,
    is_ready: { stripe: true },
  };
  coupons: any[] = [];
  /** The password was written long ago */
  isOld = false;
  alerts: Record<string, boolean> = { signups: true, limits: true };
  person = {
    ...{ id: 41, name: "Maria Souza", email: "maria@example.com" },
    ...{ app: "gestao", app_name: "Gestão", is_blocked: false },
  };
  /** If the app can be opened as someone */
  allowsVisits = true;
  company = {
    ...{ id: "c-1", tax_id: "T-2026 88", name: "Boa Viagem", people: 1 },
    ...{ suspended: false, plan: "team", credits: 1400 },
    ...{ ai_calls: 3, ai_cost_usd: 0.61, city: "", services_of_the_month: 82 },
    team: [
      {
        ...{ id: 41, name: "Maria Souza", email: "maria@example.com" },
        ...{ role: "admin", seen_at: DAY },
      },
    ],
  };
  limits = {
    ...{ short_audio: 15, longest_audio: 60, photo_mb: 2 },
    ...{ files: 4, mcp_daily: 2000 },
  };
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
      method !== "GET" &&
      (path === "/apps" ||
        /logins|keys|visits$|people\/gestao\/41$|billing\/(offer|coupons$)/.test(
          path
        ));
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
            with_companies: ["gestao"],
            unavailable: this.unavailable,
            apps: ["gestao", ...this.extra].map((id) => ({
              id,
              logins:
                id === "gestao"
                  ? {
                      ...{ ...project, ...this.logins },
                      allows_visits: this.allowsVisits,
                    }
                  : null,
              credits: this.unavailable.includes("credits")
                ? null
                : { ...project, owners: 1, used_today: 3 },
              flags: { ...project, flags: 1, on: 0 },
              billing: { ...project, owners: 0 },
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
      case "GET /apps/gestao/billing/offer":
        return [200, this.offer];
      case "PUT /apps/gestao/billing/offer":
        if (body.number !== this.offer.number) {
          return [409, { error: { code: "CHANGED_MEANWHILE" } }];
        }
        this.offer = { ...this.offer, ...body, number: body.number + 1 };
        return [200, this.offer];
      case "GET /apps/gestao/billing/overview":
        return [
          200,
          {
            by_plan: { team: 1 },
            trials: 0,
            late: 0,
            monthly: 14900,
            received: 14900,
            ended: 0,
          },
        ];
      case "GET /apps/gestao/billing/trials":
        return [
          200,
          {
            refused: { card: 3, email: 1 },
            alike: [{ owners: ["c1", "c2"], began_at: [DAY, DAY] }],
            names: { c1: "Guincho Boa Viagem" },
          },
        ];
      case "GET /apps/gestao/billing/subscribers":
        return [
          200,
          [
            {
              owner: "7",
              plan: "team",
              months: 1,
              price: 14900,
              status: "active",
              ends_at_period: false,
              created_at: DAY,
              period_ends_at: DAY,
              ended_at: null,
            },
          ],
        ];
      case "GET /apps/gestao/billing/coupons":
        return [200, this.coupons];
      case "POST /apps/gestao/billing/coupons":
        this.coupons.push({ ...body, id: "one", used: 0, disabled_at: null });
        return [201, this.coupons.at(-1)];
      case "POST /apps/gestao/billing/coupons/one/disable":
        this.coupons = [{ ...this.coupons[0], disabled_at: DAY }];
        return [204];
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
    return this.replyOfPeople(method, path, body);
  }

  private replyOfPeople(
    method: string,
    path: string,
    body: any
  ): [number, unknown?] {
    const { company, person } = this;
    switch (`${method} ${path}`) {
      case "POST /people/search":
        return [
          200,
          person.name.toLowerCase().includes(body.search) ? [person] : [],
        ];
      case "GET /people/gestao/41":
        return [
          200,
          {
            ...person,
            ...{ is_email_confirmed: true, language: "en", created_at: DAY },
            ...{ has_password: true, providers: ["google"], is_online: true },
            allows_visits: this.allowsVisits,
            visits: [
              {
                ...{ by: "Ada Admin", reason: "Blank report" },
                ...{ can_change: false, opened_at: DAY, ended_at: null },
              },
            ],
            companies: [{ ...company, role: "admin" }],
            is_missing_companies: false,
          },
        ];
      case "PUT /people/gestao/41":
        if (body.email === "taken@example.com") {
          return [409, { error: { code: "EMAIL_IN_USE" } }];
        }
        this.person = { ...person, name: body.name, email: body.email };
        return [204];
      case "PUT /people/gestao/41/blocked":
        this.person = { ...person, ...body };
        return [204];
      case "POST /people/gestao/41/visits":
        return [201, { code: "c0de", url: "http://localhost:5173/" }];
      case "PUT /apps/gestao/logins/visits":
        this.allowsVisits = body.allows_visits;
        return [204];
      case "GET /apps/gestao/companies/totals":
        return [
          200,
          {
            ...{ companies: 38, people: 61, active_people: 44 },
            ...{ services: 1204, services_by_ai: 812 },
          },
        ];
      case "GET /apps/gestao/companies":
        return [200, [company]];
      case "GET /apps/gestao/companies/c-1":
        return [200, company];
      case "PUT /apps/gestao/companies/c-1":
        this.company = { ...company, ...body };
        return [204];
      case "GET /apps/gestao/ai":
        return [
          200,
          {
            ...{ days: 30, reviewed: 100, untouched: 86 },
            fields: [{ name: "Plate", read: 100, corrected: 12 }],
            models: [
              {
                ...{ task: "capture", model: "a/model", calls: 100 },
                ...{ failed: 0.01, fallback: 0, cost_usd: 0.41 },
                ...{ cost_per_call: 0.0041, tokens_per_second: 90 },
                ...{ p50_ms: 3400, p95_ms: 7000 },
              },
            ],
          },
        ];
      case "GET /apps/gestao/limits":
        return [200, this.limits];
      case "PUT /apps/gestao/limits":
        this.limits = body;
        return [200, body];
    }
    return [404, { error: { code: "NOT_FOUND" } }];
  }
}
