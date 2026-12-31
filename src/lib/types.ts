export type ServiceName = "logins" | "credits" | "billing" | "flags";
export const SERVICES: ServiceName[] = [
  "logins",
  "credits",
  "billing",
  "flags",
];

export interface Me {
  id: string;
  name: string;
  /** Where the apps that use the ARTA account are changed */
  sso_url: string;
}

export interface Key {
  /** A number, or a longer one in ARTA.Billing */
  id: number | string;
  created_at: string;
}

interface Project {
  id: string;
  /** Its first keys are in the settings of the service, and can't be changed here */
  in_settings: boolean;
  keys: Key[];
}

export type LoginMethod = "password" | "arta" | "google" | "github" | "apple";

/** Who can have an account in an app, who can log in, and how many */
export interface Access {
  who_registers: "everyone" | "list" | "nobody";
  who_enters: "everyone" | "list";
  emails: string[];
  max_accounts: number | null;
  max_online: number | null;
}

export interface Logins {
  name: string;
  url: string;
  is_active: boolean;
  methods: LoginMethod[];
  /** The ones that work, for now */
  ready: LoginMethod[];
  /** Where the login with the ARTA account can come back to */
  redirects: string[];
  /** The page of the app that begins that login by itself */
  login_url: string;
  /** Missing with an older ARTA.SSO, as the counts */
  access?: Access;
  /** How long each login works. Missing with an older ARTA.SSO */
  duration?: Duration;
  /** If who takes care of the platform can open it as one of its users */
  allows_visits?: boolean;
  accounts?: number;
  /** People with a login that works now */
  online?: number;
}

export interface Duration {
  /** Without using the app */
  idle_minutes: number;
  /** Even using it every day */
  max_minutes: number;
  /** Logging in somewhere else ends the one before */
  one_login: boolean;
}

export interface LoginChange {
  what:
    | "created"
    | "methods"
    | "details"
    | "access"
    | "on"
    | "off"
    | "key_added"
    | "key_removed"
    | "account_changed"
    | "account_blocked"
    | "account_unblocked"
    | "account_left"
    | "password_sent"
    | "visits_on"
    | "visits_off"
    | "duration";
  /** Of a duration, what it was and what it is: `30 480 1 > 43200 129600 0` */
  detail: string;
  /** Empty when the account doesn't exist anymore */
  by: string;
  at: string;
}

/** An app, and what each service knows about it. Null when it isn't there */
export interface App {
  id: string;
  logins: (Omit<Project, "in_settings"> & Logins) | null;
  credits: (Project & { owners: number; used_today: number }) | null;
  flags: (Project & { flags: number; on: number }) | null;
  /** Missing where the backoffice doesn't take care of it */
  billing?: (Project & { owners: number }) | null;
}

export interface Apps {
  apps: App[];
  /** The ones that this backoffice takes care of */
  services: ServiceName[];
  unavailable: ServiceName[];
  /** The apps that have companies. Missing with an older server */
  with_companies?: string[];
}

/** The keys that were made. The ones of a service that failed are missing */
export type NewKeys = Partial<Record<ServiceName, string>> & {
  problem?: string;
  missing?: ServiceName;
};

export interface FeatureRules {
  enabled: boolean;
  rollout: "everyone" | "percentage" | "users";
  percentage: number;
  users: string[];
  excluded_users: string[];
}

export interface Feature extends FeatureRules {
  key: string;
  changed_by: string;
  changed_at: string;
}

export interface CreditRules {
  starting_credits: number;
  allowance: number;
  allowance_period: "day" | "week" | "month";
  /** What one person of the account uses in some hours in a row */
  session_allowance?: number | null;
  owner_daily_limit: number | null;
  project_daily_limit: number | null;
  prices: Record<string, number>;
  /** When the price follows the cost. An app without it doesn't say it */
  metered?: Metered | null;
}

/** One credit is one cent of this currency */
export interface Metered {
  currency: string;
  /** How much one dollar is */
  rate: number;
  times: number;
  minimum: number;
  step: number;
  most: number;
}

export interface AllCreditRules extends CreditRules {
  defaults: CreditRules;
  used_today: number;
}

export interface UsageDay {
  day: string;
  action: string;
  uses: number;
  credits: number;
  cost_usd: number;
}

export interface Usage {
  days: UsageDay[];
  /** Uses whose cost the app didn't say */
  without_cost: number;
}

/** Who logs in to the app */
export interface Account {
  id: number;
  name: string;
  email: string;
}

export interface OwnerRow {
  id: string;
  /** Whose it is, or null when only the id is known */
  account?: Account | null;
  credits: number;
  used: number;
  last_used_at: string | null;
}

export interface OwnerRules {
  allowance: number | null;
  daily_limit: number | null;
  unlimited: boolean;
}

export interface CreditLine {
  id: number;
  amount: number;
  allowance: number;
  reason: "welcome" | "gift" | "use" | "refund";
  action: string | null;
  created_at: string;
}

export interface Owner {
  id: string;
  account?: Account | null;
  credits: number;
  allowance: number;
  allowance_left: number;
  used_today: number;
  unlimited: boolean;
  own_rules: OwnerRules;
  history: CreditLine[];
}

export interface Alerts {
  /** An email to the owner at each new account */
  signups: boolean;
  /** And when an app reaches one of its limits */
  limits: boolean;
  /** At each payment. Only where they can be sent */
  payments?: boolean;
}

/** Money is in cents */
export interface OfferPlan {
  id: string;
  name: string;
  /** By how many months are paid at once. Empty in the free one */
  prices: Partial<Record<"1" | "6", number>>;
  /** The same, for who isn't in Brazil */
  prices_usd?: Partial<Record<"1" | "6", number>>;
  /** How many times `week_credits` */
  week: number;
  session: number;
  limits: Record<string, number>;
  referral_percent: number;
  is_highlighted: boolean;
}

/** What an app sells */
export interface Offer {
  mode: "on" | "subscribers" | "off";
  gateway: string;
  currency: string;
  plans: OfferPlan[];
  packs: {
    id: string;
    price: number;
    price_usd?: number | null;
    credits: number;
  }[];
  week_credits: number;
  trial_days: number;
  invited_trial_days: number;
  bonus_days: number;
  bought_days: number;
  referral_credits: number;
  referral_wait_days: number;
  most_referral_percent: number;
  number: number;
  /** Which gateways have their keys */
  is_ready: Record<string, boolean>;
}

export interface CouponIn {
  code: string;
  percent: number;
  /** Null for all of them */
  payments: number | null;
  most_uses: number | null;
  is_first_only: boolean;
  ends_at: string | null;
}

export interface Coupon extends CouponIn {
  id: string;
  plans: string[];
  months: number[];
  used: number;
  disabled_at: string | null;
}

export interface Subscriber {
  owner: string;
  plan: string;
  months: number;
  price: number;
  currency?: string;
  status: string;
  ends_at_period: boolean;
  created_at: string;
  period_ends_at: string | null;
  ended_at: string | null;
}

/** Who already had a trial, and accounts that may be of the same person */
export interface Trials {
  /** In the last 30 days, by what was already known */
  refused: Partial<Record<TrialReason, number>>;
  alike: { owners: string[]; began_at: string[] }[];
  /** By the id of the owner, of the apps that say it */
  names: Record<string, string>;
}
export type TrialReason = "person" | "document" | "email" | "browser" | "card";

export interface SalesOverview {
  /** What was sold in dollars, which isn't in the other two */
  monthly_usd?: number;
  received_usd?: number;
  by_plan: Record<string, number>;
  trials: number;
  late: number;
  /** In cents, what the running plans give in a month */
  monthly: number;
  /** In the last 30 days, as `ended` */
  received: number;
  ended: number;
}

/** An account of an app, whatever the app */
export interface PersonRow {
  id: number;
  name: string;
  email: string;
  app: string;
  app_name: string;
  is_blocked: boolean;
}

export interface Visit {
  /** Empty when that account doesn't exist anymore */
  by: string;
  reason: string;
  can_change: boolean;
  opened_at: string;
  /** Null while it goes on */
  ended_at: string | null;
}

export type CompanyRole = "admin" | "manager" | "staff";

export interface Person extends PersonRow {
  is_email_confirmed: boolean;
  language: string | null;
  created_at: string;
  has_password: boolean;
  providers: string[];
  is_online: boolean;
  /** Of its app */
  allows_visits: boolean;
  visits: Visit[];
  /** Null when the app has none */
  companies:
    | {
        id: string;
        name: string;
        role: CompanyRole;
        plan: string | null;
        suspended: boolean;
      }[]
    | null;
  /** The app has them, and didn't answer */
  is_missing_companies: boolean;
}

export type PersonChange = Pick<
  Person,
  "name" | "email" | "is_email_confirmed"
>;

export interface Company {
  id: string;
  /** Of any country, as it was written. Empty when there is none */
  tax_id: string;
  name: string;
  people: number;
  suspended: boolean;
  plan: string | null;
  credits: number | null;
  /** In the last 30 days */
  ai_calls: number;
  ai_cost_usd: number;
}

export interface WholeCompany extends Company {
  city: string;
  services_of_the_month: number;
  team: {
    id: number;
    name: string;
    email: string;
    role: CompanyRole;
    seen_at: string;
  }[];
}

export type Totals = Record<
  "companies" | "people" | "active_people" | "services" | "services_by_ai",
  number
>;

export interface ModelUse {
  task: string;
  model: string;
  calls: number;
  failed: number;
  fallback: number;
  cost_usd: number;
  cost_per_call: number;
  tokens_per_second: number | null;
  p50_ms: number;
  p95_ms: number;
}

/** Of the last days */
export interface AiQuality {
  days: number;
  models: ModelUse[];
  reviewed: number;
  /** Saved as the AI read them */
  untouched: number;
  fields: { name: string; read: number; corrected: number }[];
}

/** Of what is sent to the AI */
export interface Limits {
  short_audio: number;
  longest_audio: number;
  photo_mb: number;
  files: number;
  mcp_daily: number;
}
