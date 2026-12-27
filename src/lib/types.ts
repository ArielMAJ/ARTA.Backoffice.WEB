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
  accounts?: number;
  /** People with a login that works now */
  online?: number;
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
    | "key_removed";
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
  packs: { id: string; price: number; credits: number }[];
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
  status: string;
  ends_at_period: boolean;
  created_at: string;
  period_ends_at: string | null;
  ended_at: string | null;
}

export interface SalesOverview {
  by_plan: Record<string, number>;
  trials: number;
  late: number;
  /** In cents, what the running plans give in a month */
  monthly: number;
  /** In the last 30 days, as `ended` */
  received: number;
  ended: number;
}
