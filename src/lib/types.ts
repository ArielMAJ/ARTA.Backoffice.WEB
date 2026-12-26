export type ServiceName = "logins" | "credits" | "flags";
export const SERVICES: ServiceName[] = ["logins", "credits", "flags"];

export interface Me {
  id: string;
  name: string;
  /** Where the apps that use the ARTA account are changed */
  sso_url: string;
}

export interface Key {
  id: number;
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
  allowance_period: "day" | "month";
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
}
